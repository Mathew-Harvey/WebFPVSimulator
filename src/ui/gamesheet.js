/*
 * gamesheet.js: the paper sheet of the games on the ground, one for all of
 * them. The owner, 2026-12-22: "the uiux is consistent across all mini
 * games". Two of the games had a garage each, drawn twice, and two had no
 * page at all before the ride, so what a player learned in one game was no
 * use in the next.
 *
 * It is two things.
 *
 * THE LOOK, as classes any page of a game can use: `gs` the sheet, `gs-tag`
 * the red tag with the place on it, `gs-title`, `gs-line` a line of plain
 * words, `gs-badge` the mint slip, `gs-facts` the numbers, `gs-acts` the
 * buttons with `gs-go` the yellow one, and `gs-keys` the controls. A results
 * page is built from them: tag, title, facts, the list, the buttons.
 *
 * THE PAGE BEFORE THE RIDE, SetupSheet: what is picked in rows, turned with
 * left and right, the yellow button under the finger from the start, so
 * Enter, A or a tap is away. A game gives it what to say and does what it
 * asks, and never draws one.
 *
 * It is only loaded with a game, and nothing of it runs while one is played.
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

import {
  closePadRow, lightNow, litNow, nextThatWay, openPadKeys, openPadRow, padFaces, pageShell, standardPad,
} from './padkeys.js';
import { tr, translating } from '../i18n/i18n.js';
import { hasLists } from '../share/ridelists.js';
import { STEAM_EDITION } from '../steam/edition.js';

const CSS = `
/* --z: a sheet is as big a part of a big screen as it is of a laptop's */
/* and taller than 1080 it is the same page scaled up (src/ui/uiscale.js):
 * a few pixels of slack there, because zoomed text rounds a row taller and
 * a sheet that fits at 1080 must not fold into two columns at 4K */
/* a line breaks between words where the writing has no spaces to show it */
:lang(ja) .gs { word-break: auto-phrase; } :lang(ko) .gs { word-break: keep-all; overflow-wrap: break-word; }
.gs { --z: var(--ui-k, 1); --vh: calc(100vh / var(--z)); --vw: calc(100vw / var(--z)); zoom: var(--z); --i: var(--ri, #1d1a2b); position: absolute; left: clamp(18px, 4.6vw, 68px); top: 50%; transform: translateY(-50%) rotate(-1deg); box-sizing: border-box; width: min(480px, calc(var(--vw) - 36px)); max-height: calc(var(--vh) * .92 + min(8px, (var(--ui-k, 1) - 1) * 100px)); overflow: auto; scrollbar-width: none; --px: 24px; padding: 20px var(--px); color: var(--i); background: var(--cream); border: 5px solid var(--i); box-shadow: 10px 10px 0 var(--i); pointer-events: auto; }
.gs.is-wide { width: min(620px, calc(var(--vw) - 36px)); }
@media (min-width: 1700px) and (min-height: 950px) { .gs { --z: calc(1.3 * var(--ui-k, 1)); } }
.gs::-webkit-scrollbar { display: none; }
.gs[hidden], .gs [hidden] { display: none; }
.gs-tag { display: inline-block; padding: 6px 11px; font: 900 italic 14px/1 var(--ui-font); letter-spacing: .03em; color: var(--cream); background: #d9302c; transform: skewX(-8deg); }
.gs-title { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 14px; margin: 8px 0 4px; font: 900 italic 44px/1 var(--ui-font); letter-spacing: -.01em; font-variant-numeric: tabular-nums; }
.gs-title.is-big { font-size: 62px; }
.gs-badge { padding: 7px 10px; font: 900 italic 16px/1 var(--ui-font); letter-spacing: 0; background: var(--mint); border: 3px solid var(--i); transform: rotate(2deg); }
/* and it is stamped on, a beat after the page: the one thing on a results page
   the player did that they had not done before */
.gs-badge { animation: gs-stamp .3s .35s cubic-bezier(.3,1.5,.5,1) both; }
@keyframes gs-stamp { from { transform: rotate(-9deg) scale(2.6); opacity: 0; } 40% { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .gs-badge { animation: none; } }
/* A page arrives as the title's pages turn, a beat of movement, on the scale
   and translate of their own so it lies over whatever tilt each has. And on
   the results what was earned lands in turn: the bars fill, the grade and
   the medals are stamped. */
.gs { animation: gs-in .18s cubic-bezier(.2,1.4,.4,1); }
@keyframes gs-in { from { scale: .94; translate: 0 10px; } }
.gs .dr-bars u i { animation: gs-fill .55s .12s cubic-bezier(.2,.8,.3,1) both; }
@keyframes gs-fill { from { scale: 0 1; } }
.gs .dr-grade { animation: gs-stamp .3s .6s cubic-bezier(.3,1.5,.5,1) both; }
.gs .ride-medals .is-won i { animation: gs-stamp .3s .3s cubic-bezier(.3,1.5,.5,1) both; }
.gs .ride-medals .is-won.is-m1 i { animation-delay: .45s; }
.gs .ride-medals .is-won.is-m2 i { animation-delay: .6s; }
@media (prefers-reduced-motion: reduce) { .gs, .gs .dr-bars u i, .gs .dr-grade, .gs .ride-medals .is-won i { animation: none; } }
.gs-line { margin: 0 0 10px; font: 800 14px/1.4 var(--ui-font); }
.gs-facts { display: flex; flex-wrap: wrap; gap: 6px 22px; margin: 8px 0 12px; font: 800 12px/1.25 var(--ui-font); }
.gs-facts b { display: block; font: 900 italic 21px/1.1 var(--ui-font); font-variant-numeric: tabular-nums; }
.gs-bars { display: grid; grid-template-columns: auto 1fr; gap: 5px 12px; align-items: center; margin: 0 0 12px; font: 900 12px/1 var(--ui-font); }
.gs-bars i { height: 11px; border: 3px solid var(--i); background: linear-gradient(var(--c), var(--c)) no-repeat 0 0 / var(--w) 100%, #fff; }
.gs-row { display: grid; grid-template-columns: 82px 44px minmax(0, 1fr) 44px; align-items: center; gap: 6px; min-height: 48px; margin: 0 -10px; padding: 2px 7px; border: 3px solid transparent; }
.gs-row.is-on { background: #fff; border-color: var(--i); }
.gs-row > span { font: 900 14px/1.1 var(--ui-font); }
:is(:lang(fr), :lang(ru), :lang(pt)) .gs-row > span { font-size: 12.5px; }
.gs-row > b { text-align: center; font: 900 italic 19px/1.1 var(--ui-font); }
.gs-row small { display: block; margin-top: 2px; font: 800 12px/1.3 var(--ui-font); font-style: normal; text-wrap: balance; }
/* clear of the shadow of the button over it */
.gs .gs-row button.gs-open + small { margin-top: 5px; }
.gs .gs-row button.gs-open + .gs-paints { margin-top: 8px; }
.gs-row button { height: 38px; padding: 0; font: 900 19px/1 var(--ui-font); color: var(--i); background: #fff; border: 3px solid var(--i); box-shadow: 3px 3px 0 var(--i); cursor: pointer; }
.gs-row button.gs-open { width: 100%; height: auto; min-height: 38px; padding: 5px 8px; font: 900 italic 19px/1.1 var(--ui-font); }
/* a row with a page behind it and nothing to turn is one wide button, its
   small words on it: two arrows would promise a next one */
/* (the longest of the tracks' names was cut on the smallest phones) */
@media (max-width: 400px) { .gs.gs .gs-row button.gs-open.gs-open { padding-inline: 2px; font-size: 16px; } }
@media (max-width: 700px) and (max-height: 480px) { .gs.gs .gs-row button.gs-open.gs-open { padding-inline: 0; font-size: 10.5px; letter-spacing: -.02em; } .gs.gs.is-two .gs-row { column-gap: 3px; } }
@media (max-width: 380px) { .gs.gs .gs-row button.gs-open.gs-open { padding-inline: 1px; font-size: 13.5px; } .gs .gs-row { column-gap: 3px; } .gs.gs .gs-row > span { font-size: 12px; } }
.gs-row > b.is-page { grid-column: 2 / -1; margin: 3px 3px 5px 0; }
.gs-row > b.is-page small { margin-top: 3px; }
/* how much of a thing there is, between a minus and a plus */
.gs-pips { display: flex; justify-content: center; gap: 5px; margin: 5px 0 3px; } .gs-pips i { flex: 0 1 38px; box-sizing: border-box; height: 12px; border: 3px solid var(--i); background: #fff; transform: skewX(-14deg); } .gs-pips i.is-on { background: var(--mint); }
.gs-row button:disabled { opacity: .3; box-shadow: none; cursor: default; }
.gs.is-short:not(.is-mum) .gs-row > b:has(small) { padding-block: 3px; }
.gs-paints { display: flex; justify-content: center; gap: 7px; margin: 5px 5px 0; }
.gs-paints i { flex: 0 1 34px; box-sizing: border-box; min-width: 0; height: 23px; border: 3px solid var(--i); transform: skewX(-14deg); }
.gs-paints i.is-on { outline: 3px solid var(--sakura); outline-offset: 1px; }
.gs-paints i.is-press { cursor: pointer; }
/* a whole box of them, where the one in hand has to be found at a glance */
.gs-paints.is-many { gap: 0; margin-top: 7px; } .gs-paints.is-many i { height: 20px; border-width: 2px; margin-left: -2px; transform: none; } .gs-paints.is-many i.is-on { outline: 2px solid var(--i); outline-offset: 0; transform: scale(1.3, 1.45); z-index: 1; position: relative; }
.gs-acts { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 10px; margin-top: 14px; }
.gs-acts button { min-height: 44px; padding: 8px 6px; font: 900 15px/1.1 var(--ui-font); color: var(--i); background: #fff; border: 3px solid var(--i); box-shadow: 4px 4px 0 var(--i); cursor: pointer; }
.gs-acts button.gs-go { grid-column: 1 / -1; min-height: 56px; font: 900 italic 24px/1 var(--ui-font); background: var(--amber); border-width: 4px; }
.gs-acts + .gs-acts { margin-top: 10px; }
/* said over every width's own columns, a game's own among them */
.gs .gs-foot.is-results.is-results .gs-acts.gs-more.is-two-up { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.gs-acts button { position: relative; } .gs-acts .sl-slip { position: absolute; right: -8px; top: -13px; padding: 3px 6px; border-width: 2px; font-size: 11px; transform: rotate(4deg); }
.gs button:hover { background: var(--sakura); }
.gs button:focus { outline: none; }
/* the darker pink of the Controls page: the pale one was a hairline on the
   yellow button, and a pad on a sofa could not see where it was */
.gs-acts button.is-on, .gs button:is(.is-pick, :focus-visible) { outline: 4px solid #f0567f; outline-offset: 2px; }
.gs-acts button:is(.is-on, .is-pick):not(.gs-go) { background: var(--sakura); }
/* the buttons of a set up page and of the results: always in sight, at the
   foot of whatever scrolls. On the results each has the letter that presses it
   on it, while it is a keyboard that is used */
.gs:has(.gs-foot) { padding-bottom: 0; }
.gs-foot { position: sticky; bottom: 0; z-index: 2; margin: 10px calc(-1 * var(--px)) 0; padding: 4px var(--px) 18px; background: var(--cream); }
.gs-foot .gs-acts { margin-top: 0; } .gs-foot .gs-acts + .gs-acts { margin-top: 10px; }
.gs-more { grid-auto-flow: row; grid-template-columns: repeat(auto-fit, minmax(80px, 1fr)); }
.gs-more:has(> button:nth-child(4)) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.gs:is(.is-wide, .is-two) .gs-more:has(> button:nth-child(4)) { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.gs:is(.is-wide, .is-two) .gs-more:has(> button:nth-child(5):last-child) { grid-template-columns: repeat(5, minmax(0, 1fr)); }
.gs:is(.is-wide, .is-two) .gs-more:has(> button:nth-child(6):last-child) { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.gs-foot:has(+ .gs-keys) { padding-bottom: 12px; } .gs-foot + .gs-keys { margin: 0 0 18px; }
.gs-foot button::after { display: inline-block; margin-left: 8px; padding: 2px 5px; font: 900 11px/1.1 var(--ui-font); font-style: normal; vertical-align: 1px; color: var(--cream); background: var(--i); }
@media (hover: hover) { .gs:not(.is-padded) .gs-foot button[data-key]::after { content: attr(data-key); } }
.gs.is-padded .gs-foot button[data-pad]::after { content: attr(data-pad); border-radius: 1em; padding: 2px 6px; }
.gs.is-list { width: min(620px, calc(var(--vw) - 36px)); }
.gs-list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 24px; margin: 4px 0; font: 800 14px/1.2 var(--ui-font); }
.gs-list > div { display: flex; justify-content: space-between; align-items: center; gap: 8px; min-height: 32px; padding: 3px 0; border-top: 2px solid rgba(29, 26, 43, .16); box-sizing: border-box; }
.gs-list b { min-width: 0; font-weight: 800; } .gs-list span { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 3px; }
.gs-list kbd { padding: 4px 7px; font: 900 13px/1.05 var(--ui-font); background: #fff; border: 2px solid var(--i); text-align: center; }
.gs.is-list .gs-more { grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); }
/* a phone held upright turns the rows under the buttons, and this one is for whoever has not played: first there, on the page as it opens */
@media (max-width: 520px) { .gs:not(.is-two) .gs-rows { display: flex; flex-direction: column; } .gs-row.is-howto { order: -1; } }
@media (max-width: 520px) { .gs-list { grid-template-columns: minmax(0, 1fr); } }
@media (max-height: 480px) { .gs-list { font-size: 12.5px; } .gs-list > div { min-height: 25px; padding: 1px 0; } .gs-list kbd { padding: 3px 5px; font-size: 11.5px; } .gs.is-list .gs-title { display: inline-flex; margin: 0 0 0 12px; font-size: 21px; vertical-align: middle; } .gs.is-list .gs-line { display: inline-block; margin: 0 0 0 12px; } }
.gs-keys { margin: 12px 0 0; font: 800 12.5px/1.5 var(--ui-font); white-space: pre-line; }
@media (max-height: 760px) { .gs { --px: 22px; padding-block: 14px; } .gs-title { font-size: 36px; margin: 6px 0 2px; } .gs-title.is-big { font-size: 50px; } .gs-row { min-height: 42px; } .gs-row button { height: 34px; } .gs-acts { margin-top: 10px; } }
@media (max-height: 640px) { .gs > .gs-bars, .gs-keys { display: none; } .gs-acts button.gs-go { min-height: 46px; font-size: 20px; } }
/* a page with more rows than the window has room for: closer first, then two
   and two (fit() below) */
.gs.is-tight { padding-top: 12px; } .gs.is-tight > .gs-bars, .gs.is-tight:not(.is-keyed) > .gs-keys { display: none; }
.gs.is-tight .gs-title { margin: 5px 0 2px; } .gs.is-tight .gs-line { margin-bottom: 5px; } .gs.is-tight .gs-acts { margin-top: 10px; }
.gs.is-tight .gs-row { min-height: 40px; padding-block: 0; } .gs.is-tight .gs-row button { height: 32px; } .gs.is-tight .gs-row button.gs-open { height: auto; min-height: 32px; padding-block: 2px; font-size: 17px; } .gs.is-tight .gs-row small { margin-top: 0; }
.gs.is-tight .gs-paints { margin-top: 2px; } .gs.is-tight .gs-paints i { height: 12px; }
.gs.is-two { width: min(720px, calc(var(--vw) - 36px)); } .gs.is-mum .gs-row small { display: none; }
/* the rows a page folds away, and what the row in hand has to say */
.gs-note { min-height: 40px; margin: 6px 0 0; } .gs-note > :is(p, .gs-bars) { margin: 0; } .gs-note .gs-bars { grid-template-columns: auto 1fr auto 1fr; gap: 8px 10px; }
.gs .gs-row.is-more.is-more { grid-template-columns: minmax(0, 1fr); min-height: 0; } .gs .gs-row.is-more.is-more button { display: flex; flex-wrap: wrap; justify-content: center; align-content: center; gap: 2px 12px; height: auto; min-height: 36px; padding: 5px 8px; font: 800 12.5px/1.25 var(--ui-font); box-shadow: none; background: none; border-style: dashed; }
.gs-row.is-more b { font: 900 italic 15px/1.1 var(--ui-font); } .gs-row.is-more em { font-style: normal; opacity: .78; }
.gs.is-tight .gs-note { min-height: 34px; margin-top: 3px; } .gs .gs-row.is-more:has(span) { grid-column: 1 / -1; }
.gs.is-two .gs-rows { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 26px; }
/* eight rows down a small laptop's window, and the last of them was cut in half */
@media (min-width: 1000px) and (min-height: 600px) and (pointer: fine) { .gs.is-two.is-low .gs-rows:has(> :nth-child(15)) > .gs-row { min-height: 35px; } .gs.is-two.is-low .gs-rows:has(> :nth-child(15)) > .gs-row.is-more button { height: 28px; min-height: 28px; } }
/* a finger is no smaller for the page being tight */
@media (pointer: coarse) { .gs .gs-row button, .gs.is-tight .gs-row button { height: 44px; } .gs .gs-row.is-more.is-more button { min-height: 44px; } .gs .gs-acts button { min-height: 44px; } }
@media (max-width: 480px) { .gs .gs-row button, .gs.is-tight .gs-row button { height: 44px; } .gs .gs-row button.gs-open { height: auto; min-height: 44px; } .gs-paints { gap: 3px; } .gs-paints i { border-width: 2px; } }
/* three white buttons across it: the longest word ran out over the edge of its own */
@media (max-width: 480px) { .gs .gs-more button { padding-inline: 2px; font-size: clamp(11.5px, 3.3vw, 15px); } }
/* four white buttons across a phone cut the word on the third */
/* six of them on a phone held upright were three rows deep under the yellow one */
@media (max-width: 480px) { .gs.is-setup .gs-more:has(> button:nth-child(5)) { grid-template-columns: repeat(3, minmax(0, 1fr)); } .gs.is-setup .gs-more:has(> button:nth-child(5)) button { font-size: clamp(11.5px, 3.1vw, 14px); overflow-wrap: anywhere; } }
@media (max-width: 480px) { .gs.is-wide:not(.is-setup) .gs-more:has(> button:nth-child(4)) { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px 10px; } }
@media (max-width: 400px) { .gs-row { grid-template-columns: 76px 44px minmax(0, 1fr) 44px; gap: 5px; } .gs-row > b { font-size: 16px; } .gs .gs-more button { font-size: 11.5px; letter-spacing: -.03em; padding-inline: 1px; } .gs.is-tight .gs-pips { margin: 2px 0 0; } .gs.is-tight .gs-pips i { height: 9px; } }
/* The results of all four games are one row of four under the go button: a
   second row of two pushed what the run had to say off the bottom of a short
   window, and off a phone */
.gs .gs-foot.is-results .gs-more:has(> button:nth-child(4)) { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
.gs .gs-foot.is-results .gs-more button { font-size: 13.5px; padding-inline: 3px; }
.gs:lang(ru) .gs-foot.is-results .gs-more:has(> button:nth-child(5)) button { font-size: 12.5px; letter-spacing: -.03em; padding-inline: 1px; }
@media (max-width: 480px) { .gs .gs-foot.is-results .gs-more:has(> button:nth-child(4)) { gap: 6px; } .gs .gs-foot.is-results .gs-more button { font-size: 12px; padding-inline: 1px; } }
@media (max-height: 480px) { .gs .gs-foot.is-results .gs-more button { font-size: 12px; } }
/* another go and Film it, side by side: two thirds and a third */
.gs .gs-foot.is-results .gs-first { grid-auto-flow: row; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); }
.gs .gs-foot.is-results .gs-first button.gs-go { grid-column: auto; }
.gs .gs-foot.is-results .gs-first:has(.gs-next):has(> button:nth-child(3)) { grid-template-columns: minmax(0, 1.5fr) minmax(0, 1.1fr) minmax(0, .8fr); }
.gs-first .gs-next:not(.is-pick) { background: var(--mint); } .gs-next small { display: block; margin-top: 2px; font: 800 12px/1.1 var(--ui-font); }
.gs .gs-foot.is-results .gs-first button:not(.gs-go) { font: 900 italic 18px/1.1 var(--ui-font); }
@media (max-width: 480px) { .gs .gs-foot.is-results .gs-first button.gs-go { font-size: 19px; } .gs .gs-foot.is-results .gs-first button:not(.gs-go) { font-size: 15px; } }
/* a phone held upright: under the two buttons the shell keeps in the corner,
   which lay over the name of the place */
@media (max-width: 640px) and (min-height: 481px) {
  .gs.is-setup, .is-riding .gs { top: 90px; max-height: calc(var(--vh) - 108px); transform: rotate(-.6deg); }
  .is-riding .gs.ride-done { max-height: calc(var(--vh) - 96px); }
  /* the smallest: there is only Pause in the corner by then, and it is short */
  @media (max-width: 385px) and (max-height: 700px) { .is-riding .gs.ride-done { top: 50px; max-height: calc(var(--vh) - 56px); } .is-riding .gs.ride-done .gs-foot button { min-height: 40px; padding-block: 6px; } }
  .gs.is-setup .gs-row > b > button.gs-open { min-height: 44px; }
  .gs.is-setup.is-low .gs-title { display: inline-flex; margin: 0 0 2px 10px; font-size: 24px; vertical-align: middle; } .gs.is-setup.is-low .gs-line { display: none; }
  .gs.is-setup.is-low .gs-row small { line-height: 1.12; } .gs.is-setup.is-low .gs-foot { margin-top: 4px; }
}
/* a phone on its side: the rows go two and two, so the button that starts it
   is never under the fold */
@media (max-height: 480px) {
  .gs { left: max(18px, env(safe-area-inset-left)); max-height: 95vh; --px: 16px; padding-block: 10px 12px; }
  .gs.is-setup, .gs.is-wide { width: min(600px, calc(var(--vw) - 130px)); }
  .gs-title, .gs-title.is-big { font-size: 27px; margin: 4px 0 1px; }
  .gs-line { margin: 0 0 4px; font-size: 13px; }
  .gs-rows { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 26px; }
  .gs-row { grid-template-columns: 74px 40px minmax(0, 1fr) 40px; gap: 4px; min-height: 44px; padding: 0 5px; margin: 0 -8px; }
  .gs-row > span, :is(:lang(fr), :lang(ru), :lang(pt)) .gs-row > span { font-size: 11.5px; letter-spacing: -.02em; } .gs-row > b { font-size: clamp(12.5px, 1.95vw, 15px); } .gs .gs-row button.gs-open, .gs.is-tight .gs-row button.gs-open { height: auto; min-height: 34px; font-size: clamp(11.5px, 1.75vw, 14px); padding: 2px 3px; } .gs-row small { display: none; }
  .gs-paints { margin-top: 3px; gap: 4px; } .gs-paints i { flex-basis: 24px; height: 17px; border-width: 2px; }
  .gs-acts { margin-top: 8px; } .gs-row button, .gs.is-tight .gs-row button { height: 44px; }
  .gs .gs-row.is-more.is-more button { min-height: 44px; padding: 2px 6px; font-size: 12px; } .gs.is-short .gs-row > span { font-size: 11.5px; }
  .gs .gs-note { min-height: 17px; margin-top: 2px; } .gs .gs-note .gs-bars { grid-template-columns: repeat(4, auto 1fr); gap: 6px; }
  .gs-foot, .gs.is-wide .gs-foot { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2.5fr); gap: 9px; margin-top: 6px; padding-block: 4px 10px; }
  .gs-foot:not(:has(.gs-more > :nth-child(3))) { grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr); }
  .gs.is-wide .gs-foot.is-results:has(.gs-next) { grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); } .gs .is-results:has(.gs-next) .gs-acts button.gs-go, .gs .is-results:has(.gs-next) .gs-first button:not(.gs-go) { font-size: 13.5px; } .gs .is-results:has(.gs-next) .gs-more button { font-size: 11px; } .gs-next small { margin-top: 1px; font-size: 10.5px; } .gs.is-wide .gs-foot.is-results .gs-first button:not(.gs-go) { font-size: 13.5px; }
  .gs-foot .gs-acts + .gs-acts { margin-top: 0; } .gs-foot .gs-acts button { min-height: 44px; padding: 3px 2px; font-size: 12.5px; } .gs-foot .gs-acts button.gs-go { font-size: 17px; }
  /* a next step and five beside it (GT in the longer languages) is too many for
   * one line: each was 48 wide and its word cut. Two lines, the words whole. */
  .gs.is-wide .gs-foot.is-results:has(.gs-next):has(.gs-more > :nth-child(5)) { grid-template-columns: minmax(0, 1fr); gap: 6px; }
  .gs-more:has(> button:nth-child(4)), .gs.is-wide .gs-more:has(> button:nth-child(4)) { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  /* five of them in one line, as GT's set up has: each as wide as its word, or
     Leaderboard read Leaderboar */
  .gs.is-setup:is(.is-wide, .is-two) .gs-more:has(> button:nth-child(5):last-child) { grid-template-columns: repeat(5, minmax(max-content, 1fr)); }
  /* and five words of a long language need the room Ride had: it is as wide as
     it needs, and they are smaller, or Leave went off the sheet's edge */
  .gs.is-setup:is(.is-wide, .is-two) .gs-foot:has(.gs-more > :nth-child(5)) { grid-template-columns: minmax(max-content, .5fr) minmax(0, 2.5fr); gap: 7px; }
  .gs.is-setup:is(.is-wide, .is-two) .gs-foot:has(.gs-more > :nth-child(5)) .gs-more { gap: 5px; }
  .gs.is-setup:is(.is-wide, .is-two) .gs-foot:has(.gs-more > :nth-child(5)) .gs-more button { font-size: 11.5px; padding-inline: 1px; }
  /* on two lines before it is cut: while the board is away the button beside
     it says more, and this read Add your ... */
  .gs .ride-b-foot .ride-b-flag { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; white-space: normal; line-height: 1.1; }
  /* four the same, as drift's has on the web; and six in two lines of three,
     where four and two left Leaderboard no room */
  .gs.is-setup .gs-more.gs-more:has(> button:nth-child(4):last-child) { grid-template-columns: repeat(4, minmax(max-content, 1fr)); gap: 6px; }
  .gs.is-setup .gs-more.gs-more:has(> button:nth-child(4):last-child) button { font-size: 11.5px; padding-inline: 2px; }
  .gs.is-setup .gs-more.gs-more:has(> button:nth-child(6)), .gs.is-setup:not(.is-wide, .is-two) .gs-more.gs-more:has(> button:nth-child(5)) { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  /* and on the results Film it keeps its word on one line: five buttons beside
     it (drift's manga page is the fifth) left it Film over it */
  .gs .gs-foot.is-results .gs-first:not(:has(.gs-next)) { grid-template-columns: minmax(0, 2fr) minmax(max-content, 1fr); }
  /* and with four or five behind it on the same line, Ride again and Film it
     are as wide as their words and the rest share what is left: in a long
     language the first was 86 wide and on two lines */
  .gs .gs-foot.is-results:not(:has(.gs-next)):has(.gs-more > :nth-child(4)) { grid-template-columns: max-content minmax(0, 1fr); }
  .gs .gs-foot.is-results:not(:has(.gs-next)):has(.gs-more > :nth-child(4)) .gs-first { grid-template-columns: max-content max-content; }
  .gs .gs-foot.is-results:not(:has(.gs-next)):has(.gs-more > :nth-child(4)) .gs-first button { padding-inline: 6px; }
  .gs .gs-foot.is-results:not(:has(.gs-next)):has(.gs-more > :nth-child(5)) .gs-more { gap: 5px; }
  .gs .gs-foot.is-results:not(:has(.gs-next)):has(.gs-more > :nth-child(5)) .gs-more button { font-size: 11px; padding-inline: 0; letter-spacing: -.02em; }
  .gs.is-two { width: min(600px, calc(var(--vw) - 130px)); padding-top: 7px; } .gs.is-two .gs-row { min-height: 44px; } .gs.is-two .gs-line { display: none; }
  .gs.is-low .gs-title { display: inline-flex; margin: 0 0 0 12px; font-size: 21px; vertical-align: middle; } .gs.is-low .gs-row { min-height: 44px; }
}
/* the smallest there is: the name of a paint or a track between its arrows
   has fifty pixels, and was cut at both ends */
@media (max-height: 480px) and (max-width: 660px) { .gs.is-setup .gs-row > b > button.gs-open.gs-open { padding-inline: 0; font-size: 10.5px; letter-spacing: -.03em; } .gs.is-setup .gs-row { grid-template-columns: 65px 40px minmax(0, 1fr) 40px; } }
@media (min-height: 481px) and (max-width: 380px) { .gs.is-setup .gs-row > b > button.gs-open.gs-open { padding-inline: 2px; font-size: 15px; letter-spacing: -.02em; } }
@media (max-height: 480px) and (min-width: 661px) and (max-width: 700px) { .gs.is-setup.is-two .gs-row > b > button.gs-open.gs-open { padding-inline: 0; font-size: 11px; letter-spacing: -.03em; } }
/* A phone of the usual size on its side has the height for another go and
   Film it over the rest, the same in all four games (GT and the bikes had it,
   drift and the surf had seven buttons in one line) */
@media (max-height: 480px) and (min-height: 381px) {
  .gs .gs-foot.is-results:not(:has(.gs-next)):has(.gs-more > :nth-child(4)) { grid-template-columns: minmax(0, 1fr); gap: 6px; }
  .gs .gs-foot.is-results:not(:has(.gs-next)):has(.gs-more > :nth-child(4)) .gs-first { grid-template-columns: minmax(0, 2fr) minmax(max-content, 1fr); }
  .gs .gs-foot.is-results:not(:has(.gs-next)):has(.gs-more > :nth-child(4)) .gs-more button { font-size: 12px; padding-inline: 2px; letter-spacing: 0; }
}
/* and a smaller one as well when there are five and the words are not English:
 * each had 46 to stand in and Einrichten was Einrich. The rows above scroll. */
@media (max-height: 380px) {
  .gs:not(:lang(en)) .gs-foot.is-results:not(:has(.gs-next)):has(.gs-more > :nth-child(5)) { grid-template-columns: minmax(0, 1fr); gap: 5px; }
  .gs:not(:lang(en)) .gs-foot.is-results:not(:has(.gs-next)):has(.gs-more > :nth-child(5)) .gs-first { grid-template-columns: minmax(0, 2fr) minmax(max-content, 1fr); }
  .gs:not(:lang(en)) .gs-foot.is-results:not(:has(.gs-next)):has(.gs-more > :nth-child(5)) .gs-acts button { min-height: 38px; }
}
/* and where that is still too much, a phone smaller again or one held
   upright, the rows scroll and the buttons do not */
.gs.is-low { scroll-padding: 8px 0 calc(var(--foot, 120px) + 8px); }
`;

/* The look, once a page. */
export function sheetLook() {
  if (!document.getElementById('gs-css')) {
    const s = document.createElement('style');
    s.id = 'gs-css';
    s.textContent = CSS;
    document.head.append(s);
  }
}

export function make(tag, cls = '', text = '') {
  const e = document.createElement(tag);
  e.className = cls;
  if (text) {
    e.textContent = text;
  }
  return e;
}

export function press(text, act, cls = '') {
  const b = make('button', cls, text);
  b.type = 'button';
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    b.blur();
    pageShell.sound('select');
    act();
  });
  return b;
}

/* The same words in every game (docs/mini-games-pattern.md). */
export const WORDS = Object.freeze({
  setUp: 'Set up', film: 'Watch your film', list: 'Leaderboard', leave: 'Leave', quad: 'Film it',
});

/*
 * THE BUTTONS UNDER THE RESULTS, one row for all four games. They had four:
 * one that answered the arrows, one the stick, one only Enter, and none with
 * a way out on it, so what a player learned in one was no use in the next.
 *
 *   go    [the words, what it does]: the yellow one, another go
 *   quad  [the words, what it does]: Film it, beside the yellow one, off the
 *         wheel and onto the quad (the owner, 2026-12-24, who did not find it)
 *   next  [the words, a small line under them, what it does]: the mint one
 *         beside those, for a race against somebody nearer their own pace
 *   setUp, film   what those two do; without a film there is no button
 *   extra [the words, what it does]: a button only one of them has, or none
 *   pedal true where a radio's pitch is the pedal, as padkeys.js has it
 *
 * The order, the words and the keys are here and nowhere else: R, G, F,
 * and Escape or B for Leave. Those two put the light on Leave and the second
 * press goes, because the first is as often the end of a run still being
 * ridden, and the film of it is gone with the page. In a room G is the host's
 * Start, so there it is not Set up.
 *
 * It answers the foot to put on the page, and open() to give the page to the
 * keys and the pad once it is up.
 */
let askRoom = null;
export function resultActs(panel, {
  go, next = null, setUp, film = null, extra = null, quad = null, pedal = false,
}) {
  const first = make('div', 'gs-acts');
  const more = make('div', 'gs-acts gs-more');
  const again = press(tr(go[0]), go[1], 'gs-go');
  again.dataset.key = 'R';
  first.append(again);
  if (next) {
    const b = press(tr(next[0]), next[2], 'gs-next');
    b.append(make('small', '', tr(next[1])));
    first.append(b);
  }
  if (quad) {
    first.append(press(tr(quad[0]), quad[1]));
  }
  if (next || quad) {
    first.classList.add('gs-first');
  }
  const room = Boolean(pageShell.room());
  const keys = { KeyR: again };
  const put = (text, code, letter, act) => {
    const b = press(tr(text), act);
    if (letter) {
      b.dataset.key = letter;
      keys[code] = b;
    }
    more.append(b);
    return b;
  };
  put(WORDS.setUp, 'KeyG', room ? '' : 'G', setUp);
  if (film) {
    put(WORDS.film, 'KeyF', 'F', film);
  }
  if (extra) {
    put(extra[0], '', '', extra[1]);
  }
  const leave = put(WORDS.leave, '', '', () => pageShell.leave());
  leave.dataset.key = 'Esc';
  leave.dataset.pad = padFaces(standardPad()).b;
  leave.hidden = !pageShell.leave;
  const foot = make('div', 'gs-foot is-results');
  foot.append(first, more);
  /* Four in a row is narrower than a long word on an upright phone (Russian
   * for Set up ran out over its button): there they go two and two. */
  const roomFor = () => {
    if (!foot.isConnected) {
      window.removeEventListener('resize', roomFor);
      return;
    }
    more.classList.remove('is-two-up');
    /* by where the letters are: a word centred on its button spills out of
     * both sides of it, which the button's own width does not say */
    const spills = (b) => {
      const box = b.getBoundingClientRect();
      const words = document.createRange();
      words.selectNodeContents(b);
      return [...words.getClientRects()].some((r) => r.right > box.right + 1 || r.left < box.left - 1);
    };
    if ([...more.querySelectorAll('button')].some((b) => !b.hidden && spills(b))) {
      more.classList.add('is-two-up');
    }
  };
  return {
    foot,
    open: () => {
      openPadRow(panel, {
        cls: 'is-pick',
        pedal,
        first: again,
        keys,
        back: () => {
          if (litNow() === leave) {
            leave.click();
          } else {
            lightNow(leave);
          }
        },
      });
      /* measured once the page's translator has had it */
      requestAnimationFrame(roomFor);
      /* one page listens at a time: the window kept every results page of a
       * sitting, buttons and all, until somebody next sized it (2026-12-25) */
      window.removeEventListener('resize', askRoom);
      askRoom = roomFor;
      window.addEventListener('resize', askRoom);
    },
  };
}

/* Whether the rest of the rows are out, on a page that folds them: kept as
 * long as the page is, so whoever wants them all has them after every race. */
let unfolded = false;

/*
 * `read` answers what the page says now, and is asked again after every
 * press, so a row that changes another row needs nothing said about it:
 *
 *   tag    the place: 'Raijin Ridge'
 *   title  what is being picked: the car's name, or 'Set up'
 *   line   one line about it, or nothing
 *   bars   [[name, 0 to 1, colour]], or nothing
 *   best   the player's best here, in words, or nothing
 *   say    what has to be known before it starts, there on every window
 *   rows   [{ name, value, small, paints: [css], paint: index, turn(d), open }]
 *          `pick` true lets a mouse press one of the paints, which is as many
 *          turns of the row at once
 *          `open` is what pressing the value does, where there is a page of
 *          them to look at: the arrows still turn the row, and a row with
 *          `open` and no `turn` has none and is the button alone. A row with
 *          `level: [at, of]` is an amount: a minus and a plus instead of the
 *          arrows, that many of so many bars lit, and it stops at both ends.
 *          `keep` says its `small` on the row, on a page that folds too
 *   go     { label, act }: the yellow button
 *   more   [{ label, act, mark }]: the white ones under it, `mark` an element
 *          laid on the button's corner (the "On Steam" slip)
 *   lists  { list, way }: the world list this page is about, by the track
 *          picked and the help it is set to. The Leaderboard button is put
 *          before the last by this file, for every game alike, where there
 *          are lists.
 *   keys   the controls, for the hands this player has
 *   leave  false for a page over another one, which has no Leave of its own
 *   howto  { kind, list(), learn, skip, change }: a row of its own, on the page
 *          however much of it is folded, for every button there is. It turns
 *          the page over to `list()`, [[what it does, what it is on]], for
 *          `kind`, what is in the hands. The line at the foot has the first
 *          few of them and no window under 640 high has that. `learn` is the
 *          game's lesson from the beginning, `skip` the end of the one that is
 *          on, `change` the page that moves a button, each null where there
 *          is none
 *
 * Leave is the last white button of every one of them, put there here.
 *
 * `first` folds the page: the names of the rows that are always there. The
 * others are behind one button, More, with what the nearest of them are set
 * to on it, and what a row has to say (its `small`, the car's bars) is said in
 * one place under the rows, for the row in hand. A game with eleven rows had a
 * page as tall as the window and the car behind it.
 *
 * `back` is what Escape and B do: true if it went somewhere, back to the
 * results the page was opened from. With nothing behind it they are Leave, for
 * a player on their own; in a room they are the pause, which has Leave on it,
 * so that one press never takes anybody away from their friends. `turned` is told each time a
 * row is turned, after it has: the click, the saving, the car changed.
 */
export class SetupSheet {
  constructor(host, read, { back = null, turned = null, first = null } = {}) {
    sheetLook();
    this.read = read;
    this.back = back;
    this.turned = turned;
    this.first = first;
    this.el = make('div', `gs is-setup${this.first ? ' is-short' : ''}`);
    host.append(this.el);
    this.at = null;
    this.fitted = () => this.fit();
    window.addEventListener('resize', this.fitted);
    /* A page asked for from the pause is drawn while the pause still hides
     * it, and measured then it fits anything: it kept one column with half
     * its rows behind the buttons. Measured again when it comes into sight. */
    if (typeof ResizeObserver === 'function') {
      let seen = false;
      this.watch = new ResizeObserver(() => {
        const now = Boolean(this.el) && this.el.clientHeight > 0;
        if (now && !seen) {
          this.fit();
        }
        seen = now;
      });
      this.watch.observe(this.el);
    }
    document.body.classList.add('is-setup');
    this.draw();
    openPadKeys(this.el, (code) => this.key(code));
  }

  get open() {
    return Boolean(this.el);
  }

  /* What the page says now, and with some of its rows folded the button that
   * has the others, which is a row like any other to a key or a pad. */
  said() {
    const s = this.read();
    if (this.listing && s.howto) {
      return this.buttons(s);
    }
    if (s.howto) {
      s.rows = [...s.rows, { name: tr('How to play'), value: tr('Every button'), howto: true, open: () => this.turnOver(true) }];
    }
    if (!this.first) {
      return s;
    }
    const rest = s.rows.filter((r) => !r.howto && !this.first.includes(r.name));
    if (rest.length > 1) {
      const act = () => {
        unfolded = !unfolded;
        this.at = unfolded ? s.rows.indexOf(rest[0]) : s.rows.length - 1;
        this.draw();
      };
      s.rows = [...s.rows, { name: unfolded ? 'Fewer settings' : 'More settings', rest: unfolded ? [] : rest.slice(0, 3), turn: act, open: act }];
    }
    return s;
  }

  /* The other side of the page: every button, and the lesson. */
  buttons(s) {
    const H = s.howto;
    const back = { label: tr('Back'), act: () => this.turnOver(false) };
    return {
      tag: s.tag,
      title: tr('How to play'),
      line: tr(H.kind),
      rows: [],
      list: H.list(),
      go: H.learn ? { label: tr('Show me how'), act: H.learn } : back,
      more: [
        ...(H.skip ? [{ label: tr('Skip the lesson'), act: () => {
          H.skip();
          this.draw();
        } }] : []),
        ...(H.change ? [{ label: tr('Change a button'), act: H.change }] : []),
        ...(H.learn ? [back] : []),
      ],
    };
  }

  turnOver(on) {
    if (on) {
      this.was = this.at;
    }
    this.listing = on;
    this.at = on ? null : this.was;
    this.draw();
  }

  /* Whether a row is on the page as it stands. */
  shown(i) {
    const r = this.s.rows[i];
    return !this.first || unfolded || !r || Boolean(r.rest) || Boolean(r.howto) || this.first.includes(r.name) || !this.s.rows.some((q) => q.rest);
  }

  draw() {
    if (!this.el) {
      return;
    }
    const s = this.said();
    const more = [...(s.more || [])];
    if (s.lists && hasLists(STEAM_EDITION)) {
      /* before the last of them: filming is last in every game. Its page loads
       * when it is asked for, and whoever has left by then is not shown it
       * over the menu */
      more.splice(-1, 0, { label: tr(WORDS.list), act: () => import('./listpage.js').then((m) => this.el && this.el.isConnected && m.openLists(s.lists)).catch((e) => console.warn('lists: the page did not load', e)) });
    }
    /* `leave: false` is a page that lies over another one (the Leaderboard):
     * its way out is Back, and a Leave on it quit the game from a list, or
     * did nothing at all from a track door with no game under it. */
    if (pageShell.leave && !s.list && s.leave !== false) {
      more.push({ label: tr(WORDS.leave), act: pageShell.leave });
    }
    this.s = { ...s, more };
    /* the rows, then the yellow button, then the white ones */
    this.n = s.rows.length + 1 + more.length;
    if (this.at === null || this.at >= this.n) {
      this.at = s.rows.length;
    }
    /* a row nobody can see is in hand: somebody has come back to it */
    if (!this.shown(this.at)) {
      unfolded = true;
      this.draw();
      return;
    }
    const top = this.el.scrollTop;
    const out = [make('span', 'gs-tag', s.tag), make('h2', 'gs-title', s.title)];
    if (s.line) {
      out.push(make('p', 'gs-line', s.line));
    }
    const bars = make('div', 'gs-bars');
    for (const [name, v, c] of s.bars || []) {
      const i = make('i');
      i.style.setProperty('--w', `${Math.round(v * 100)}%`);
      i.style.setProperty('--c', c);
      bars.append(make('span', '', name), i);
    }
    if (s.bars && !this.first) {
      out.push(bars);
    }
    if (s.best && !this.first) {
      out.push(make('p', 'gs-line', s.best));
    }
    if (s.say) {
      out.push(make('p', 'gs-line is-said', s.say));
    }
    const rows = make('div', 'gs-rows');
    s.rows.forEach((r, i) => {
      const row = make('div', `gs-row${r.howto ? ' is-howto' : ''}${i === this.at ? ' is-on' : ''}`);
      if (!this.shown(i)) {
        return;
      }
      if (r.rest) {
        const b = press('', r.open);
        b.append(make('b', '', r.name));
        for (const e of r.rest) {
          const w = make('span');
          w.append(make('em', '', e.name), ' ', make('i', '', e.value));
          b.append(w);
        }
        row.classList.add('is-more');
        row.append(b);
        rows.append(row);
        return;
      }
      const v = make('b', '', r.open || r.own ? '' : r.value);
      if (r.own) {
        /* somebody's name, which is the same in every language */
        const who = make('span', '', r.value);
        who.dataset.i18n = 'off';
        v.append(who);
      }
      const page = Boolean(r.open) && !r.turn;
      if (r.open) {
        const o = press(r.value, () => {
          this.at = i;
          r.open();
        }, 'gs-open');
        o.setAttribute('aria-label', `${tr(r.name)}: ${tr(r.value)}`);
        v.append(o);
      }
      if (r.level) {
        const p = make('div', 'gs-pips');
        for (let k = 0; k < r.level[1]; k += 1) {
          p.append(make('i', k < r.level[0] ? 'is-on' : ''));
        }
        v.append(p);
      }
      if (r.small && (!this.first || r.keep)) {
        (page ? v.firstElementChild : v).append(make('small', '', r.small));
      }
      if (r.paints) {
        const p = make('div', `gs-paints${r.paints.length > 8 ? ' is-many' : ''}`);
        r.paints.forEach((css, k) => {
          const c = make('i', k === r.paint ? 'is-on' : '');
          c.style.background = css;
          if (r.pick) {
            c.classList.add('is-press');
            c.addEventListener('click', () => this.turn(i, k - r.paint));
          }
          p.append(c);
        });
        v.append(p);
      }
      if (page) {
        v.classList.add('is-page');
        row.append(make('span', '', r.name), v);
        rows.append(row);
        return;
      }
      const l = press(r.level ? '\u2212' : '\u2039', () => this.turn(i, -1));
      const n = press(r.level ? '+' : '\u203a', () => this.turn(i, 1));
      l.setAttribute('aria-label', r.level ? `${r.name}, less` : `${r.name}, the one before`);
      n.setAttribute('aria-label', r.level ? `${r.name}, more` : `${r.name}, the next`);
      if (r.level) {
        l.disabled = r.level[0] <= 0;
        n.disabled = r.level[0] >= r.level[1];
      }
      if (!r.turn) {
        /* the only one there is */
        l.style.visibility = 'hidden';
        n.style.visibility = 'hidden';
      }
      row.append(make('span', '', r.name), l, v, n);
      rows.append(row);
    });
    out.push(rows);
    this.el.classList.toggle('is-list', Boolean(s.list));
    if (s.list) {
      const list = make('div', 'gs-list');
      for (const [what, on] of s.list) {
        const e = make('div');
        const keys = make('span');
        for (const k of on.split(' / ')) {
          keys.append(make('kbd', '', k));
        }
        e.append(make('b', '', what), keys);
        list.append(e);
      }
      out.push(list);
    }
    if (this.first && !s.list) {
      const note = make('div', 'gs-note');
      const r = s.rows[this.at];
      /* with nothing to say of that one, the best there is, or what the top
       * row has: that a lap is too tight for a field is why there is no race */
      const up = s.rows.find((e) => e.small && this.first.includes(e.name));
      note.append(r && r.name === 'Car' && s.bars ? bars : make('p', 'gs-line', (r && !r.keep && r.small) || s.best || (up && !up.keep ? up.small : '')));
      out.push(note);
    }
    const g = s.rows.length;
    const go = make('div', 'gs-acts');
    go.append(press(s.go.label, s.go.act, `gs-go${this.at === g ? ' is-on' : ''}`));
    const foot = make('div', 'gs-foot');
    foot.append(go);
    out.push(foot);
    if (more.length) {
      const m = make('div', 'gs-acts gs-more');
      more.forEach((b, i) => {
        const w = press(b.label, b.act, this.at === g + 1 + i ? 'is-on' : '');
        if (b.act === pageShell.leave) {
          /* the letter on it, as on the results */
          w.dataset.key = 'Esc';
          w.dataset.pad = padFaces(standardPad()).b;
        }
        if (b.mark) {
          w.append(b.mark);
        }
        m.append(w);
      });
      foot.append(m);
    }
    if (s.keys) {
      out.push(make('p', 'gs-keys', s.keys));
    }
    this.el.replaceChildren(...out);
    this.settle(top);
    if (translating()) {
      /* the page's own translator goes over it once this is done, and other
       * words are other lengths: measured again when it has */
      queueMicrotask(() => this.el && this.settle(top));
    }
  }

  settle(top) {
    this.fit();
    /* and once more when the page's watcher has put it in the player's own
     * language, which is longer than English more often than not */
    requestAnimationFrame(this.fitted);
    this.el.scrollTop = top;
    const on = this.el.querySelector('.gs-row.is-on');
    if (on && this.el.classList.contains('is-low')) {
      on.scrollIntoView({ block: 'nearest' });
    }
  }

  /* The buttons are never under the fold. How many rows there are is the
   * game's, and how tall the window is the player's, so it is measured: as
   * drawn if it fits, closer together if not, then the rows two and two (a
   * narrow phone held upright has no second column), and last the rows scroll
   * under the buttons. */
  fit() {
    const e = this.el;
    if (!e) {
      return;
    }
    e.classList.remove('is-tight', 'is-keyed', 'is-two', 'is-mum', 'is-low');
    const over = () => e.scrollHeight > e.clientHeight + 1;
    if (over()) {
      /* closer together there is often room again for what the keys are */
      e.classList.add('is-tight', 'is-keyed');
      if (over()) {
        e.classList.remove('is-keyed');
      }
      if (window.innerWidth > 640 && over()) {
        e.classList.add('is-two');
        /* two and two is half as tall, and what a row has to say for itself
         * goes only where that is not enough */
        if (over()) {
          e.classList.add('is-mum');
        }
      }
      if (over()) {
        e.classList.add('is-low');
        /* a row walked to is not left behind them */
        const foot = e.querySelector('.gs-foot');
        e.style.setProperty('--foot', `${foot ? foot.offsetHeight : 0}px`);
      }
    }
  }

  turn(i, d) {
    this.at = i;
    if (!this.s.rows[i].turn) {
      this.draw();
      return;
    }
    /* a click for a setting that changed: held right at the end of its run,
     * a pad clicked six times a second at nothing */
    const said = (r) => (r ? `${r.value}|${r.level ? r.level[0] : ''}|${r.paint ?? ''}` : '');
    const name = this.s.rows[i].name;
    const was = said(this.s.rows[i]);
    this.s.rows[i].turn(d);
    if (this.s.rows[i].rest) {
      return;
    }
    if (this.turned) {
      this.turned();
    }
    this.draw();
    if (!this.s || said(this.s.rows.find((r) => r.name === name)) !== was) {
      pageShell.sound('adjust');
    }
  }

  /* A key, or a pad's press by the key it stands for. True if it was one of
   * the page's. Enter on a row starts too: a row is turned, not chosen,
   * but for one with a page of its own, which it opens. */
  key(code) {
    if (!this.el) {
      return false;
    }
    /* a page over this one has the keys: a wheel's and a stick's come here */
    if (this.over) {
      this.over(code);
      return true;
    }
    const g = this.s.rows.length;
    const down = code === 'ArrowDown' || code === 'KeyS';
    const right = code === 'ArrowRight' || code === 'KeyD';
    if (down || code === 'ArrowUp' || code === 'KeyW') {
      if (this.at > g) {
        /* the white buttons stand side by side: up and down are off them, to
         * the yellow one and round to the first row, not along them */
        const all = [...this.el.querySelectorAll('.gs-acts button:not(.gs-go)')];
        const to = nextThatWay(all, all[this.at - g - 1], down ? 'down' : 'up');
        this.at = to ? g + 1 + all.indexOf(to) : (down ? 0 : g);
      } else {
        do {
          this.at = (this.at + (down ? 1 : this.n - 1)) % this.n;
        } while (!this.shown(this.at));
      }
      pageShell.sound('move');
      this.draw();
      const on = this.el.querySelector('.gs-row.is-on, button.is-on');
      if (on) {
        on.scrollIntoView({ block: 'nearest' });
      }
    } else if (right || code === 'ArrowLeft' || code === 'KeyA') {
      if (this.at < g) {
        this.turn(this.at, right ? 1 : -1);
      } else {
        const was = this.at;
        this.at = Math.max(g, Math.min(this.n - 1, this.at + (right ? 1 : -1)));
        if (this.at !== was) {
          pageShell.sound('move');
        }
        this.draw();
      }
    } else if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') {
      const row = this.s.rows[this.at];
      pageShell.sound('select');
      if (row && row.open) {
        row.open();
      } else {
        (this.at > g ? this.s.more[this.at - g - 1] : this.s.go).act();
      }
    } else if (code === 'Escape') {
      pageShell.sound('back');
      if (this.listing) {
        this.turnOver(false);
        return true;
      }
      if (this.back && this.back() !== false) {
        return true;
      }
      if (!pageShell.leave || pageShell.room()) {
        return false;
      }
      /* As on the results: Escape or B puts the light on Leave and the second
       * press goes. A set up page asked for in the middle of a go was one
       * press from throwing the player out of the game. */
      const i = (this.s.more || []).findIndex((m) => m.act === pageShell.leave);
      if (i < 0 || this.at === g + 1 + i) {
        pageShell.leave();
      } else {
        this.at = g + 1 + i;
        this.draw();
        const on = this.el.querySelector('.gs-acts button.is-on');
        if (on) {
          on.scrollIntoView({ block: 'nearest' });
        }
      }
    } else {
      return false;
    }
    return true;
  }

  close() {
    if (this.el) {
      closePadRow(this.el);
      window.removeEventListener('resize', this.fitted);
      if (this.watch) {
        this.watch.disconnect();
      }
      this.el.remove();
      /* the lists lie over a set up page that is still there */
      document.body.classList.toggle('is-setup', Boolean(document.querySelector('.gs.is-setup')));
      this.el = null;
    }
  }
}
