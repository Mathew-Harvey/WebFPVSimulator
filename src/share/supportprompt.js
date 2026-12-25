/*
 * supportprompt.js: the soft support prompt, once on every exit from a flight.
 *
 * A small, dismissible prompt shown on the title screen each time a pilot
 * leaves a flight for the menu (trigger 'exit', from the pause menu's Quit
 * to title, a results screen's Back to title, or Escape on either). It used
 * to come at a new personal best, after 20 minutes of flying and after
 * publishing a map, at most once a week; all four are gone, and nothing
 * here gates on time any more. The two opt-outs stay: Settings > Advanced >
 * Support prompts, and the localStorage key below. Never during a run.
 * The one wait: an exit that lands on the Mini games page shows it on the
 * next title page instead, where it covers no game (main.js onFlightExit).
 *
 * ON THE PAGE, NOT IN A SCREEN. Until 2026-10-05 the shell put the prompt
 * inside .screen-results or .screen-paused. A screen is pointer-events
 * none, which its children inherit, so a click on the close button or a
 * link went through to the page behind it, and the prompt went hidden with
 * the screen and came back on the next one. The builder put it inside its
 * dialog, which has none of these styles. So the prompt goes on the body,
 * the one place every page has, and whoever shows it puts it away (main.js
 * does so the moment the screen it was shown on is left).
 *
 * This file is part of WebFPVSimulator.
 *
 * WebFPVSimulator is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or (at
 * your option) any later version.
 *
 * WebFPVSimulator is distributed in the hope that it will be useful, but
 * WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU
 * General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with WebFPVSimulator. If not, see <https://www.gnu.org/licenses/>.
 */

import { counting, eventsUrl } from './stats.js';
import { COFFEE_TIER_URL, PATREON_MARK, PAYPAL_BLUE, PAYPAL_MARK, PAYPAL_NOTE, markSvg, openPaypal, wishlistAnchor } from './patreon.js';
import { batteryIcon, supportArt } from '../ui/gatepages.js';
import { PAD_HEAD, PAD_WORDS, PHONE_HEAD, PHONE_WORDS, steamFit } from './steamfit.js';

const SUPPORT_PROMPT_KEY = 'webfpv.support.prompt.v1';
const SUPPORT_DISABLED_KEY = 'webfpv.support.disabled.v1';

/* The shell's settings, where Settings > Advanced > Support prompts is
 * kept: SETTINGS_KEY in src/ui/ui.js, and SHELL_SETTINGS_KEY in
 * src/trackbuilder/app.js reads the same blob. Read here so the builder,
 * which is another page and has no settings of its own for this, keeps a
 * pilot's Off as well as the shell does. */
const SHELL_SETTINGS_KEY = 'webfpv.settings.v3';

/* A link with its tags added as parameters. Appending '?utm_source=...' to
 * an address that already had a query wrote two question marks into the
 * Patreon link, and the tier id became '29740590?utm_source=sim-prompt'. */
function tagged(base, params) {
  const url = new URL(base);
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }
  return url.href;
}

/* Stripe tip link: one-off, USD $5 suggested, payer can change the amount */
export const TIP_URL = 'https://donate.stripe.com/6oU6oHcIKdj85iW0FC8so0s';


/* The panel's words. The first is the owner's own, of 2026-10-30, and is
 * what the panel says wherever the Steam sticker may not show. */
export const SUPPORT_WORDS = 'I build WebFPV in my spare time. If you\'re enjoying it, buy me a $1 coffee on Patreon or a one-off battery to help keep it free.';
export const STEAM_PROMPT_HEAD = 'Like flying it? Own it.';
export const STEAM_PROMPT_WORDS = 'WebFPV is out on Steam. It flies offline, keeps your career in Steam Cloud and runs race nights on a LAN. One payment, and it backs the sim.';
export const SUPPORT_SECOND_WORDS = 'Or help keep the browser game free:';

/* The last time the prompt was shown. A record only: nothing gates on it. */
function writePromptState(lastShownMs) {
  try {
    localStorage.setItem(SUPPORT_PROMPT_KEY, JSON.stringify({ lastShownMs }));
    return true;
  } catch (e) {
    return false;
  }
}

/* Check if the prompt is disabled in settings: this module's own key, or
 * the shell's Support prompts switch set to Off. */
export function isPromptDisabled() {
  try {
    if (localStorage.getItem(SUPPORT_DISABLED_KEY) === 'true') {
      return true;
    }
    const raw = localStorage.getItem(SHELL_SETTINGS_KEY);
    const shell = raw ? JSON.parse(raw) : null;
    return Boolean(shell && shell.supportPrompts === false);
  } catch (e) {
    return false;
  }
}

export function disablePrompt() {
  try {
    localStorage.setItem(SUPPORT_DISABLED_KEY, 'true');
    return true;
  } catch (e) {
    return false;
  }
}

/* Every exit shows it, unless the pilot has said no. */
export function canShowPrompt() {
  return !isPromptDisabled();
}

/* Record that the prompt was shown and send a tracking beacon */
function recordPromptShown(trigger) {
  writePromptState(Date.now());
  try {
    if (counting()) {
      const body = JSON.stringify({ v: 1, kind: 'support_prompt_shown', source: `sim-${trigger}` });
      navigator.sendBeacon(eventsUrl(), new Blob([body], { type: 'text/plain;charset=UTF-8' }));
    }
  } catch (e) {
    /* No beacon in this browser, or it refused. The prompt is already showing. */
  }
}

/* Record a click on one of the support options. The board counts a
 * support click from 'sim' or 'landing' and refuses any other source
 * (SUPPORT_SOURCES in its src/validate.js), so the 'sim-prompt-pb' this
 * sent was never counted. A prompt's click is the simulator's; which
 * prompt it was rides on the link itself, as ref and client_reference_id. */
function recordPromptClick(trigger, target) {
  try {
    if (counting()) {
      const body = JSON.stringify({ v: 1, kind: 'support_click', source: 'sim', target });
      navigator.sendBeacon(eventsUrl(), new Blob([body], { type: 'text/plain;charset=UTF-8' }));
    }
  } catch (e) {
    /* No beacon */
  }
}

/*
 * Show the support prompt. `trigger` is 'exit' (the pilot left a flight
 * for the menu), and rides on the beacon's source ('sim-exit') and the tip
 * link's client_reference_id.
 * `onSettings`, when given, is what the Settings button does, and without
 * it there is no Settings button: the builder has no settings room to
 * open, and a button that only closed the prompt said otherwise. Returns
 * the prompt, on the body, or null when it is not to be shown.
 *
 * A MANGA PANEL, NOT A BOX (the owner, 2026-10-30: "totally integrated into
 * the theme, like a proper manga cartoon panel call out with art and
 * everything"). It lands on the gate, so it is drawn as one more panel of
 * that page: a frame in the ink line leaning the way the gate's cards
 * lean, a burst with the quad and its cup of coffee in it (gatepages.js
 * draws them, so it is the same hand), the message in a narration box
 * hung over the panel's edge, and buttons cut like the gate's Back button,
 * each in its own colour: Patreon's coral, the battery's amber, Steam's
 * navy.
 *
 * STEAM LEADS since 2026-11-28. The Steam edition went on sale on the
 * 27th, and the owner's plan of the 28th ("ensure we drive sales", then
 * "yes after flight prompts") turns the panel round: in the browser
 * edition the narration box sells the Steam edition and its sticker is the
 * first button, and the three that pay for the free game sit under it,
 * smaller, with a line of their own. Same panel, same off switch, shown no
 * more often than before. Where the sticker may not show (wishlistAllowed)
 * the panel is the old one, with the owner's first words unchanged.
 */
export function showSupportPrompt(trigger, { onSettings = null } = {}) {
  if (!canShowPrompt() || !document.body) {
    return null;
  }

  recordPromptShown(trigger);

  const prompt = document.createElement('div');
  prompt.className = 'support-prompt';
  prompt.setAttribute('role', 'dialog');
  prompt.setAttribute('aria-label', 'Support WebFPV');

  /* The frame leans; this leans back, so the words stand up straight. */
  const inner = document.createElement('div');
  inner.className = 'support-prompt-in';

  const art = document.createElement('div');
  art.className = 'support-prompt-art';
  const kicker = document.createElement('span');
  kicker.className = 'support-prompt-kicker';
  kicker.textContent = 'From the dev';
  art.innerHTML = supportArt();
  art.prepend(kicker);
  /* The shout is drawn, so a screen reader is told it in words. */
  const shout = document.createElement('span');
  shout.className = 'sr-only';
  shout.textContent = 'Keep it flying!';
  art.append(shout);

  /* The sticker first: whether it exists decides which panel this is. */
  /* A pad or radio pilot who has flown a while, and a pilot on a phone,
   * get words that fit them (steamfit.js); everyone else, the generic ones. */
  const fit = steamFit();
  const wishBtn = wishlistAnchor('prompt', 'support-prompt-steam', null, fit || '');

  const message = document.createElement('p');
  message.className = 'support-prompt-message';
  let second = null;
  if (wishBtn) {
    const head = document.createElement('strong');
    head.className = 'support-prompt-head';
    head.textContent = fit === 'pad' ? PAD_HEAD : fit === 'phone' ? PHONE_HEAD : STEAM_PROMPT_HEAD;
    const words = fit === 'pad' ? PAD_WORDS : fit === 'phone' ? PHONE_WORDS : STEAM_PROMPT_WORDS;
    message.append(head, document.createTextNode(` ${words}`));
    second = document.createElement('p');
    second.className = 'support-prompt-second';
    second.textContent = SUPPORT_SECOND_WORDS;
  } else {
    message.textContent = SUPPORT_WORDS;
  }

  const actions = document.createElement('div');
  actions.className = 'support-prompt-actions';

  const patreonBtn = document.createElement('a');
  patreonBtn.href = tagged(COFFEE_TIER_URL, { utm_source: 'sim-prompt', ref: 'sim-prompt' });
  patreonBtn.target = '_blank';
  patreonBtn.rel = 'noopener noreferrer';
  patreonBtn.className = 'support-prompt-btn support-prompt-btn-primary';
  const patreonWord = document.createElement('span');
  patreonWord.textContent = 'Buy Mat a coffee $1/mo';
  patreonBtn.append(markSvg(PATREON_MARK, '#0b1116'), patreonWord);
  patreonBtn.addEventListener('click', () => {
    recordPromptClick(trigger, 'patreon');
  });

  const tipBtn = document.createElement('a');
  tipBtn.href = tagged(TIP_URL, { utm_source: 'sim-prompt', client_reference_id: `prompt-${trigger}`, ref: 'sim-prompt' });
  tipBtn.target = '_blank';
  tipBtn.rel = 'noopener noreferrer';
  tipBtn.className = 'support-prompt-btn support-prompt-btn-tip';
  const tipWord = document.createElement('span');
  tipWord.textContent = 'One-off $5';
  tipBtn.innerHTML = batteryIcon();
  tipBtn.append(tipWord);
  tipBtn.addEventListener('click', () => {
    recordPromptClick(trigger, 'tip');
  });

  /* PayPal, any amount. A button and not a link: the address is built on the
   * press (openPaypal), so it is not in the page, and PayPal loads nothing
   * before it. */
  const paypalBtn = document.createElement('button');
  paypalBtn.type = 'button';
  paypalBtn.className = 'support-prompt-btn support-prompt-btn-paypal';
  paypalBtn.title = PAYPAL_NOTE;
  paypalBtn.setAttribute('aria-label', PAYPAL_NOTE);
  const paypalWord = document.createElement('span');
  paypalWord.textContent = 'Donate with PayPal';
  paypalBtn.append(markSvg(PAYPAL_MARK, PAYPAL_BLUE), paypalWord);
  paypalBtn.addEventListener('click', () => {
    openPaypal(`prompt-${trigger}`);
    recordPromptClick(trigger, 'paypal');
  });

  let settingsBtn = null;
  if (typeof onSettings === 'function') {
    settingsBtn = document.createElement('button');
    settingsBtn.type = 'button';
    settingsBtn.className = 'support-prompt-btn-text';
    settingsBtn.textContent = 'Settings';
    settingsBtn.addEventListener('click', () => {
      prompt.remove();
      onSettings();
    });
  }

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'support-prompt-close';
  closeBtn.setAttribute('aria-label', 'Close');
  closeBtn.textContent = '\u00d7';
  closeBtn.addEventListener('click', () => {
    prompt.remove();
  });

  actions.append(patreonBtn, tipBtn, paypalBtn);
  const foot = document.createElement('div');
  foot.className = 'support-prompt-foot';
  if (settingsBtn) {
    foot.append(settingsBtn);
  }
  if (wishBtn) {
    /* Steam's sticker on a line of its own under the narration box, then
     * the smaller line and the three smaller buttons. */
    const lead = document.createElement('div');
    lead.className = 'support-prompt-lead';
    lead.append(wishBtn);
    actions.classList.add('is-second');
    inner.append(art, message, lead, second, actions, foot);
  } else {
    inner.append(art, message, actions, foot);
  }
  prompt.append(inner, closeBtn);
  document.body.append(prompt);

  return prompt;
}
