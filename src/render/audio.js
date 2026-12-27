/*
 * audio.js: motor noise as a flight instrument, and a mix around it.
 *
 * Pilots fly quads by ear as much as by eye: the motor tone tells you
 * what the throttle is doing before the picture does, and the beat between
 * four slightly different motor speeds is what makes a quad sound like a
 * quad instead of a drone. So this is per motor, driven by that motor's own
 * RPM, not a single throttle-scaled loop.
 *
 * THE MOTOR REGISTER, and why it is low. An early round's graph put the
 * oscillators in the kilohertz range with square partials to 8 kHz, and the
 * owner called it loud screaming. The next put the fundamental at the blade
 * pass, RPM over 60 times three blades, which on the plant of that day was
 * 130 to 430 Hz in flight: a hum with body. That register is the one the
 * owner liked, in his words "low softened quiet, not obtrusive", and later
 * the one he asked to have back ("a little bit too high pitch", "old session
 * 5 go pro", "a touch more base").
 *
 * THEN THE PLANT MOVED AND THIS FILE DID NOT. src/native/plant.c was refitted
 * to a real 2207 1900 kV motor, which hovers near 9,000 RPM and turns 26,000
 * flat out, so the blade pass became 450 Hz in a hover and 1,300 Hz on a
 * punch, over lowpasses capped at 430 and 800 Hz. The motors were cut away
 * by their own filter as the throttle went up: 26 dB from a hover to full,
 * measured, which is silence under the wind (2026-12-27, out of
 * bug-1f1da08e, "sound not working except for bumping sound").
 *
 * So the fundamental is the SHAFT now, once a turn: 150 Hz in a hover, 430
 * flat out, the old register on the real plant. It is a tone a quad makes
 * (no prop is perfectly balanced, and a camera bolted to the frame hears
 * that first), and the blade pass is still there as its third harmonic. The
 * pitch is still exactly proportional to each motor's own RPM. And the
 * lowpass follows the tone and always stays above it, so it can muffle a
 * motor and can never remove one. See MOTOR_LP_BASE.
 * scripts/motor-voice-check.js flies the plant and holds all of this, so
 * the next refit that moves the RPM fails a check and not a pilot.
 *
 * IT WAS STILL THE LOUDEST THING IN THE RENDER. On a flight trace the
 * motor stem measured -18.45 dBFS against the music's -28.34 and the
 * wind's -32.99, so every one of those claims was aspiration rather than
 * measurement, and the owner came back with a number: the motors need to be
 * about 70 percent quieter than the music. 70 percent quieter in amplitude
 * is a factor of 0.3, so 10.5 dB of RATIO, and it is split rather than
 * taken all from one side: 4.0 dB off the motor voice gains here, 6.5 dB on
 * to the bed in music.js. The split is forced. The motors were carrying
 * the mix's loudness, and taking the whole 10.5 dB off them alone measured
 * a flight render at -24.7 dBFS, outside the -20 to -14 dBFS band the
 * loudness bar asks for. Every figure is in PROGRESS.md either side of
 * the change. The flight instrument survives because the information is
 * in the PITCH, which is untouched.
 *
 * THE AMBIENCE IS GONE. It was a looped lowpassed-noise buffer with a
 * handful of sine birds, and the owner heard it as a hum. The stem, the
 * bake, the settings row and the airspeed fade are all removed. A saved
 * ambienceLevel is ignored.
 *
 * MOTORS AND WIND, 70 PERCENT DOWN. Applied on the stem buses as
 * FLIGHT_STEM 0.3, so a Motors or Wind setting of 5 is the same ratio
 * it always was, just 10.5 dB quieter against the music. The pitch and the
 * rise with throttle are the voice law, not the bus, and do not move with it.
 *
 * THE CUES. A gate pass is a satisfying CLICK now, a knuckle of filtered
 * noise over a falling tick, not a synth blip; a frame graze is the same
 * family an octave and a half down, so the reward and the penalty cannot
 * be confused. The menu makes small clicks of the same family through
 * ui(). All of it runs on the two pooled cue voices that already existed:
 * no event creates a node.
 *
 * Music is the recorded crates in assets/music, Opus in a WebM with an mp3
 * fallback, played by src/render/music.js through one MediaElementSource
 * on this same mix. Cues still duck it. The generated drum and bass crate
 * is gone. There are two crates and setMusicContext says which one is
 * wanted: the flight records while the pilot is flying, a quieter two
 * record bed everywhere else. Cues only ever fire in flight, so the duck
 * is a flight thing and the menu bed never sees it.
 *
 * The graph is built by attach(ctx), which takes any BaseAudioContext, and
 * update() takes the time to schedule at. Both exist so that
 * scripts/audio-probe.js can build this exact graph on an
 * OfflineAudioContext, drive it from a scripted RPM trace, and render it to a
 * buffer an FFT can read. A claim about the mix with no rendered buffer
 * behind it is a claim about nothing, and there is no way to hear this
 * container. The live path passes no time and reads ctx.currentTime, which is
 * what it did before.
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

import { Music } from './music.js';

/*
 * The motor voice's fundamental, in cycles a turn of the shaft. One: the
 * shaft itself. The prop this plant is built around is a 5 x 4.3 x 3, so the
 * blade pass is three times this and is the third harmonic of MOTOR_WAVE.
 * It was three, the blade pass, until 2026-12-27: see THEN THE PLANT MOVED
 * above for why that could not stay both audible and pleasant.
 */
const TONES_PER_TURN = 1;
/*
 * How much of each motor's difference from the mean of the four is heard.
 *
 * The beat between four slightly different motors is what makes a quad sound
 * like a quad, and in a hover, where they are a couple of hundred RPM apart,
 * it is a slow shimmer. In a turn they are two thousand apart and on a
 * throttle chop five, and at this pitch that is tones 35 to 80 Hz from each
 * other inside one critical band, which an ear hears as grating and not as
 * four motors: by a dissonance model over a real lap, up to twice as rough
 * as the voice before it. At three tenths a hover is smoother than it was, a
 * straight is level with it and a turn is a third over. The mean is exact, so
 * the pitch the pilot flies on is untouched.
 */
const MOTOR_SPREAD_KEPT = 0.3;
/* The top of the plant's range, 26,000 RPM at full throttle on a full pack
 * (src/native/plant.c), which is where the throttle's share of the loudness
 * is all in. It was 9,000, which is a hover, so the whole of the flight was
 * past the top of the law. */
const MOTOR_FULL_RPM = 26000;
/* The kinds the menus click with (Audio.ui). Audio.event hands them on. */
const UI_KINDS = new Set(['select', 'back', 'move', 'adjust']);

/*
 * The motor lowpass, in Hz: a base and a share of the fundamental, 350 Hz at
 * idle, 400 in a hover, 540 flat out. It opens as the motor works, which is
 * most of what effort sounds like, and NOTHING CAPS IT, because a cap is what
 * silenced the motors: a corner that stops while the tone goes on up is a
 * mute button on the throttle. This one is above the fundamental for any
 * shaft under 38,000 RPM, well past what the plant turns. What keeps the top soft is that the tone is
 * low, that the wave has next to nothing over its third harmonic, and
 * CAM_LP_HZ below. The share is under one on purpose, so the harmonics are
 * tucked further in as the pitch rises instead of climbing with it.
 */
const MOTOR_LP_BASE = 320;
const MOTOR_LP_SHARE = 0.5;
/*
 * THE ACTION CAMERA REGISTER. The owner (2026-10-17) found the motors a
 * little too high pitched and asked for the sound of old GoPro Session 5
 * footage with its wind filter on: bassy, muffled, the highs gone. These two
 * shared nodes on the motor bus are that: a low shelf for the thump of the
 * wind screen and a second pole at 800 Hz so the upper harmonics are muffled
 * rather than merely quieter. Two nodes on the bus, none per motor, nothing
 * per frame. Until 2026-12-27 a hover's lowest tone was at 450 Hz and the
 * shelf is under 200, so the bass he asked for was mostly heard with the
 * throttle shut; with the shaft as the fundamental it is there in the air.
 */
const CAM_SHELF_HZ = 200;
const CAM_SHELF_DB = 4;
const CAM_LP_HZ = 800;
const MOTOR_COMP_THRESHOLD = -30;
const MOTOR_COMP_TRIM = 0.55;
/*
 * Below this the motor stem is silent. A stationary quad was not quiet: with
 * the oscillator floored at 20 Hz and a 0.119 idle gain, the title screen
 * measured -21.5 dBFS of 20 to 46 Hz drone, which is louder than the entire
 * music bed at maximum and sits directly on top of the bass line. No headphone
 * reproduces it as pitch, so it was pure wasted headroom.
 */
const MOTOR_MUTE_RPM = 600;
/*
 * The motor voice as a chosen spectrum rather than a filtered sawtooth.
 *
 * A sawtooth through two lowpasses gave harmonics at exact integer multiples
 * with the first three within 7.5 dB of each other and nothing modulating
 * them, which a reviewer correctly called a nasal synth buzz rather than air
 * being moved. These are the harmonics of one turn of the shaft: the shaft,
 * its octave, the blade pass (an octave and a fifth, so the three of them
 * are a chord and not a buzz), then next to nothing but a little of the
 * blade pass's own octave at the sixth. Magnitudes 0.50, 0.52, 0.64, 0.08,
 * 0.04, 0.08, with the phases scrambled across real and imaginary so the
 * waveform is not a sawtooth's sharp ramp. The second and third are as
 * strong as they are for small speakers: a laptop has next to nothing at a
 * hover's 150 Hz, and an ear given 300 and 450 hears the 150 anyway.
 */
const MOTOR_WAVE_REAL = [0, 0.0, 0.4921, 0.4123, 0.0412, -0.0327, 0.0746];
const MOTOR_WAVE_IMAG = [0, 0.5, -0.1681, 0.4895, -0.0686, -0.023, 0.029];
/* The voice's level: the base at a standstill and the rise on top of it, all
 * in by MOTOR_FULL_RPM. The base is low so that a chopped throttle is quiet,
 * as a motor doing nothing is, and because down there the tone is a growl.
 * The compressor on the bus takes about two thirds of the rise back. */
const MOTOR_GAIN_BASE = 0.085;
const MOTOR_GAIN_RISE = 0.33;
/*
 * How far the motor tone wanders, in cents, driven by slow noise. A real
 * shaft does not turn at a mathematically constant rate, and this is the
 * difference between a synthesiser and a motor.
 */
const MOTOR_DETUNE_CENTS = 5.2;

/*
 * The binaural focus tone. 6 Hz is in the theta band, 4 to 8 Hz, and 220 Hz
 * is the carrier, chosen high enough to sit above the motor fundamental's
 * hover range and low enough that a binaural difference is a difference of
 * carriers rather than of overtones. It is off by default, it is a setting,
 * and the interface says it needs headphones and claims nothing else.
 */
const MASTER_CEILING = 0.85;
/*
 * 1000 Hz, not 220 Hz, and the move is forced by a measurement.
 *
 * At 220 Hz the carrier sat inside the blade pass tone's own range. At hover
 * the left ear's motors run 209.4 and 211.7 Hz, 8 to 11 Hz from a 220 Hz
 * carrier, and a reviewer measured what that does: switching the focus tone on
 * raised the LEFT EAR'S OWN monaural amplitude modulation at 8.3 Hz by
 * 17.66 dB, to 10.8 percent depth. A binaural tone whose whole point is that
 * neither ear hears a modulation was generating a tremolo in one ear. It was
 * also 14.6 dB below the motor content in its own third octave, so it was
 * inaudible as a tone while being audible as an artefact.
 *
 * 1000 Hz is clear of the fundamental at every throttle setting and clear of
 * its second harmonic at full throttle, and it is below the 2 kHz floor of the
 * band A1 protects. Binaural beating is less effective this high, which is a
 * real cost, and it is the cost of not injecting a tremolo.
 */
const FOCUS_CARRIER_HZ = 1000;
const FOCUS_BEAT_HZ = 6;

/*
 * Keep 30 percent of the motor and wind stems. The owner asked to drop
 * both by 70 percent, relative to the rest of the mix. Applied on the
 * stem buses so the RPM-to-gain law and the pitch the pilot flies on are
 * untouched. Music and cues do not ride
 * these buses.
 */
const FLIGHT_STEM = 0.3;

/* The voice's own figures, for scripts/motor-voice-check.js, which holds them
 * to the plant. */
export const MOTOR_VOICE = Object.freeze({
  fullRpm: MOTOR_FULL_RPM,
  muteRpm: MOTOR_MUTE_RPM,
  tonesPerTurn: TONES_PER_TURN,
  spreadKept: MOTOR_SPREAD_KEPT,
});

/* How many times in a row the context may be asked back on its own, with no
 * gesture behind it, before it is left for the next one. See stateChanged. */
const SELF_WAKES = 3;

/*
 * Duck a bus, starting from where it actually IS.
 *
 * cancelScheduledValues followed by setValueAtTime(1) is a JUMP TO UNITY
 * whenever a second cue arrives while the first one is still ducking: the
 * bus is at 0.28, the schedule is cleared, and the next sample is 1. That
 * is a step on the motors, the wind and the music, at the exact instant a
 * cue is playing over them, and a step is a click. Two gates a tenth of a
 * second apart put one in. It has to start from the current value.
 *
 * Deeper wins. If the bus is already further down than this cue asks for,
 * the duck stays where it is and only the release is rescheduled: raising
 * it to the shallower depth would be the same step in the other direction.
 */
function duckParam(g, t, depth, seconds, attack) {
  const from = g.value;
  if (typeof g.cancelAndHoldAtTime === 'function') {
    g.cancelAndHoldAtTime(t);
  } else {
    g.cancelScheduledValues(t);
  }
  g.setValueAtTime(from, t);
  const to = from < depth ? from : depth;
  g.linearRampToValueAtTime(to, t + attack);
  g.linearRampToValueAtTime(1, t + seconds);
}

export class MotorAudio {
  constructor() {
    this.ctx = null;
    this.motors = [];
    this.enabled = false;
    this.master = null;
    this.noiseGain = null;
    this.level = 0.5; /* mix level, driven by the volume setting */
    /* Per stem, each 0 to 1, driven by their own settings rows. These
     * mirror the DEFAULTS in src/ui/ui.js divided by ten, and the probe
     * measures at exactly these values when no mix argument is given. */
    this.mix = { motors: 0.5, wind: 0.5, music: 0.5, focus: 1, ambience: 0, effects: 1 };
    this.focusOn = false;
    this.music = new Music();
    /* Every AudioNode this instance owns, for P12. A node created and
     * dropped without being counted is exactly the leak P12 forbids, so
     * the count is kept where the nodes are made rather than derived by
     * reading the file later. */
    this.nodes = [];
    /* How many times the context has been asked back without a gesture since
     * it last ran: see stateChanged. */
    this.selfWakes = 0;
    /* The context time the live update last scheduled at: see update. */
    this.liveT = -1;
  }

  /*
   * THE GAMES' SOUND, OFF WHILE THE TAB IS AWAY.
   *
   * Every one of them is set once a frame, and a hidden page has no frames: a
   * race car left at full throttle held its note at -33 dBFS for as long as
   * its driver was in another tab. The quad's own mix is taken down by one
   * last update there; this is the same for whatever comes in by preMaster.
   * It comes back a moment after the page does, when the first frame has said
   * what each of them is to be, so a game that is paused comes back silent.
   */
  hush(on) {
    if (!this.preMaster) {
      return;
    }
    const t = this.ctx.currentTime;
    const g = this.preMaster.gain;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(on ? 0 : 1, on ? t : t + 0.4, 0.04);
  }

  /* P12: steady state AudioNode count. */
  nodeCount() {
    return this.nodes.length;
  }

  /* Volume from the settings screen, zero to one. */
  setLevel(v) {
    this.level = Math.max(0, Math.min(1, v));
  }

  setEnabled(on) {
    this.enabled = Boolean(on) && Boolean(this.ctx);
    if (!this.enabled) {
      this.music.pause();
    } else {
      this.music.resume();
    }
  }

  /*
   * Per stem levels. Any subset; a missing key is left alone. Each one has
   * to make a MEASURABLE difference in the probe output, so each lands on a
   * real bus gain rather than on a label.
   */
  setMix(m) {
    if (!m) {
      return;
    }
    if (typeof m.motors === 'number') {
      this.mix.motors = Math.max(0, Math.min(1, m.motors));
    }
    if (typeof m.wind === 'number') {
      this.mix.wind = Math.max(0, Math.min(1, m.wind));
    }
    if (typeof m.music === 'number') {
      this.mix.music = Math.max(0, Math.min(1, m.music));
      this.music.setLevel(this.mix.music);
    }
    if (typeof m.focus === 'number') {
      this.mix.focus = Math.max(0, Math.min(1, m.focus));
    }
    if (typeof m.effects === 'number') {
      /* The cues (crash, gate, graze, landing, takeoff, menu taps). Read when
       * a cue fires and by nothing else: no node, no per frame work. */
      this.mix.effects = Math.max(0, Math.min(1, m.effects));
    }
    if (typeof m.ambience === 'number') {
      /* Kept so the probe can still name the stem. Always silent. */
      this.mix.ambience = 0;
    }
    this.applyBuses();
  }

  setMusicEnabled(on) {
    this.music.setEnabled(on);
  }

  /* Which music track, or 'rotation' for a random start then the crate
   * in order. A setting, safe before attach: the player object holds it
   * as data. This is the FLIGHT crate. The menu bed is not selectable. */
  setMusicTrack(sel) {
    this.music.setTrack(sel);
  }

  /*
   * 'flight' or 'menu': which crate the bed should be playing. Driven off
   * the screen by the shell, because the shell is the only side that
   * knows what is on screen, and safe before attach for the same reason
   * setMusicTrack is.
   */
  setMusicContext(name) {
    this.music.setContext(name);
  }

  skipMusic(dir) {
    this.music.skip(dir);
  }

  musicStatus() {
    return this.music.status();
  }

  setFocusEnabled(on) {
    this.focusOn = Boolean(on);
    this.applyBuses();
  }

  applyBuses() {
    if (!this.motorBus) {
      return;
    }
    this.motorBus.gain.value = this.mix.motors * FLIGHT_STEM;
    this.windBus.gain.value = this.mix.wind * FLIGHT_STEM;
    /* The focus tone is quiet on purpose. It is a tone under a mix, not a
     * test signal, and two steady carriers at any real level would mask the
     * flight instrument. */
    this.focusBus.gain.value = this.focusOn ? this.mix.focus * 0.15 : 0;
  }

  /* Browsers require a user gesture before audio starts. */
  start() {
    if (this.ctx) {
      this.wake();
      this.enabled = true;
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) {
      return;
    }
    this.attach(new Ctx());
    this.enabled = true;
  }

  /*
   * BRING A CONTEXT THE BROWSER TOOK AWAY BACK. bug-453fb074, "SOUND JUST
   * STOPPED WORKING", on a Mac, from a pilot flying a radio. A browser
   * suspends a context for its own reasons (an output device changing, a
   * sleep, a tab put away, and 'interrupted' on Safari), and nothing here ever
   * asked for it back: start() had a resume for it, but the shell only calls
   * start() while there is no context yet, so that line could not run after
   * the first gesture. Measured in the real shell, suspending the context and
   * then pressing a key and clicking left it suspended with its clock stopped,
   * for good, while the settings said sound was on.
   *
   * resume() is a promise that rejects when the browser will not have it yet,
   * for want of a gesture: that is not an error here, the next gesture asks
   * again. `automatic` is the statechange path below, which is limited in how
   * often it may ask, and a gesture starts that allowance over.
   */
  wake(automatic = false) {
    const c = this.ctx;
    if (!c || typeof c.resume !== 'function' || (c.state !== 'suspended' && c.state !== 'interrupted')) {
      return;
    }
    if (!automatic) {
      this.selfWakes = 0;
    }
    const p = c.resume();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {});
    }
  }

  /*
   * The context changed state on its own. A radio pilot makes no keypress and
   * no click for the whole flight, so waiting for a gesture would leave them
   * in silence until they reached for the keyboard; a page that has had one
   * gesture may resume in Chrome without another. A few tries and then stop,
   * so a browser that suspends again at once is not argued with in a loop.
   */
  stateChanged() {
    const c = this.ctx;
    if (!c) {
      return;
    }
    if (c.state === 'running') {
      this.selfWakes = 0;
      return;
    }
    if (!this.enabled || this.selfWakes >= SELF_WAKES) {
      return;
    }
    this.selfWakes += 1;
    this.wake(true);
  }

  /* What the browser is doing with the context, for a bug report: without it
   * "the sound stopped" cannot be told from a setting or a mute. */
  report() {
    return { state: this.ctx ? this.ctx.state : 'none', on: this.enabled };
  }

  /*
   * Build the graph on any BaseAudioContext. Called by start() with a live
   * AudioContext and by the probe with an OfflineAudioContext. Does not
   * set enabled: the caller decides, because the probe wants the mix up
   * from sample zero and the shell wants it to follow a setting.
   */
  /* A context that changes state on its own is asked back: see stateChanged. */
  watchState(ctx) {
    if (ctx && typeof ctx.addEventListener === 'function') {
      ctx.addEventListener('statechange', () => this.stateChanged());
    }
  }

  attach(ctx, destination) {
    this.ctx = ctx;
    /* A new context's clock starts again from zero: see update. */
    this.liveT = -1;
    this.watchState(ctx);
    const out = destination || ctx.destination;
    /* One place where nodes come into existence, so the P12 count cannot
     * drift from the graph. */
    const keep = (n) => {
      this.nodes.push(n);
      return n;
    };

    /*
     * Master, and a soft clip in front of it.
     *
     * A3 wants a normal flight render between -20 and -14 dBFS with a true
     * peak below -1 and not one sample at or over full scale, and the mix now
     * has four stems and two one shot cues that can all peak together. A soft
     * knee at the end is what makes that hold at every stem setting instead
     * of only at the ones that were measured.
     */
    const shaper = keep(ctx.createWaveShaper());
    const CURVE = 1024;
    const curve = new Float32Array(CURVE);
    for (let i = 0; i < CURVE; i += 1) {
      const x = (i / (CURVE - 1)) * 2 - 1;
      /* tanh, normalised so the curve still passes through plus and minus
       * one: linear to about half scale, then bending. */
      curve[i] = Math.tanh(x * 1.6) / Math.tanh(1.6);
    }
    shaper.curve = curve;
    shaper.oversample = '2x';
    const master = keep(ctx.createGain());
    master.gain.value = 0.0;
    shaper.connect(master);
    master.connect(out);
    this.master = master;
    /* What everything that is not the quad comes in by: the cars, bikes and
     * waves of the games on the ground, and the cars going by a quad
     * (src/car/carsound.js, src/game/ridesound.js). One gain for the lot, so
     * a page put away is quiet in one place: see hush. */
    this.preMaster = keep(ctx.createGain());
    this.preMaster.connect(shaper);

    /* Stem buses. Everything a setting can move lands on one of these. */
    /*
     * The flight duck. A cue used to duck the MUSIC, and the music was the one
     * stem that never masked anything: enabling the bed changes a full throttle
     * render's total RMS by 0.014 dB, because it sits 26 dB below the motors.
     * What masks a cue is the motors and the wind, so those are what a cue
     * ducks now. Measured before the change: a gate cue had -0.13 dB of
     * advantage over its own masking and a crash had -17.29 dB, so on a full
     * throttle crash the player was told nothing at all.
     */
    const flightDuck = keep(ctx.createGain());
    flightDuck.gain.value = 1;
    flightDuck.connect(shaper);
    this.flightDuck = flightDuck;

    const motorBus = keep(ctx.createGain());
    motorBus.gain.value = this.mix.motors * FLIGHT_STEM;
    /* Nothing below 60 Hz from the motors. The fundamental is 150 Hz in a
     * hover and 50 with the throttle shut in the air, so what this removes is
     * rumble no headphone renders as pitch, and it is exactly the band the
     * bass line needs. */
    const motorHp = keep(ctx.createBiquadFilter());
    motorHp.type = 'highpass';
    motorHp.frequency.value = 60;
    motorHp.Q.value = 0.7;
    const camShelf = keep(ctx.createBiquadFilter());
    camShelf.type = 'lowshelf';
    camShelf.frequency.value = CAM_SHELF_HZ;
    camShelf.gain.value = CAM_SHELF_DB;
    const camLp = keep(ctx.createBiquadFilter());
    camLp.type = 'lowpass';
    camLp.frequency.value = CAM_LP_HZ;
    camLp.Q.value = 0.5;
    motorBus.connect(motorHp);
    motorHp.connect(camShelf);
    /*
     * A LIGHT COMPRESSOR on the motor bus (the owner, 2026-11-02: "a touch more
     * bass in the motor sounds with a little compression"). One shared node,
     * none per motor, run by the browser's audio thread, so nothing on the
     * main thread and nothing per frame. Low ratio, soft knee and a slow
     * release: it settles the beating between the four motors and the
     * throttle swell into one fatter body instead of squashing anything.
     */
    const camComp = keep(ctx.createDynamicsCompressor());
    camComp.threshold.value = MOTOR_COMP_THRESHOLD;
    camComp.knee.value = 12;
    camComp.ratio.value = 3;
    camComp.attack.value = 0.02;
    camComp.release.value = 0.25;
    camShelf.connect(camLp);
    camLp.connect(camComp);
    /* The compressor's automatic make up gain is about 6 dB at these settings,
     * which would have been a loud motor and not "a touch more bass", so it is
     * trimmed back here, after the compressor, where it cannot change what the
     * compressor does. Measured on the flight trace, see PROGRESS.md. */
    const camTrim = keep(ctx.createGain());
    camTrim.gain.value = MOTOR_COMP_TRIM;
    camComp.connect(camTrim);
    camTrim.connect(flightDuck);
    this.motorBus = motorBus;
    const windBus = keep(ctx.createGain());
    windBus.gain.value = this.mix.wind * FLIGHT_STEM;
    windBus.connect(flightDuck);
    this.windBus = windBus;
    const focusBus = keep(ctx.createGain());
    focusBus.gain.value = 0;
    focusBus.connect(shaper);
    this.focusBus = focusBus;

    /*
     * One slow noise source feeding every motor's detune, so the motor
     * tone wanders instead of sitting on an exact frequency. One buffer and one
     * gain rather than one per motor, which costs two nodes instead of five;
     * the wobble is therefore common in CENTS across the four, and since each
     * motor runs at its own RPM the resulting frequency deviation still
     * differs. Correlated wobble is the honest cost of the node budget.
     */
    const dLen = Math.floor(ctx.sampleRate * 4);
    const dBuf = ctx.createBuffer(1, dLen, ctx.sampleRate);
    const dCh = dBuf.getChannelData(0);
    let ds = 24680;
    let dSmooth = 0;
    for (let i = 0; i < dLen; i += 1) {
      ds = (ds * 1103515245 + 12345) & 0x7fffffff;
      /* One pole smoothing so the detune wanders over tenths of a second
       * rather than buzzing: a fast random detune is just noise. */
      dSmooth += 0.0009 * (((ds / 0x3fffffff) - 1.0) - dSmooth);
      dCh[i] = dSmooth * 12;
    }
    const detuneSrc = keep(ctx.createBufferSource());
    detuneSrc.buffer = dBuf;
    detuneSrc.loop = true;
    const detuneGain = keep(ctx.createGain());
    detuneGain.gain.value = MOTOR_DETUNE_CENTS;
    detuneSrc.connect(detuneGain);
    detuneSrc.start();

    const motorWave = ctx.createPeriodicWave(
      new Float32Array(MOTOR_WAVE_REAL),
      new Float32Array(MOTOR_WAVE_IMAG),
    );
    for (let m = 0; m < 4; m += 1) {
      const osc = keep(ctx.createOscillator());
      osc.setPeriodicWave(motorWave);
      osc.frequency.value = 50;
      detuneGain.connect(osc.detune);
      /* One lowpass now, not two. The spectrum is chosen rather than carved
       * out of a sawtooth, so there is almost nothing above the fifth harmonic
       * to remove and one gentle filter is enough of a safety net. */
      const lp1 = keep(ctx.createBiquadFilter());
      lp1.type = 'lowpass';
      lp1.frequency.value = 600;
      lp1.Q.value = 0.7;
      const gain = keep(ctx.createGain());
      gain.gain.value = 0.0;
      /* Spread the four motors across the stereo field so the beating
       * between them is audible, the way it is behind real goggles. */
      const pan = ctx.createStereoPanner ? keep(ctx.createStereoPanner()) : null;
      if (pan) {
        pan.pan.value = [0.45, 0.32, -0.45, -0.32][m];
      }
      osc.connect(lp1);
      lp1.connect(gain);
      if (pan) {
        gain.connect(pan);
        pan.connect(motorBus);
      } else {
        gain.connect(motorBus);
      }
      osc.start();
      this.motors.push({ osc, lp1, gain });
    }

    /* Air rush: one second of deterministic noise, looped. Lowpassed, not
     * bandpassed: a bandpass on noise is a whistle, and what a pilot hears
     * at speed is broadband air. */
    const len = Math.floor(ctx.sampleRate);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    let s = 12345;
    for (let i = 0; i < len; i += 1) {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      ch[i] = (s / 0x3fffffff) - 1.0;
    }
    /*
     * THE WIND HAS ITS OWN BUFFER, SOFTER AND LONGER. The cues share the white
     * buffer above, but the wind is the one sound that runs for minutes, so it
     * is where a loop seam or a hiss gets heard. Four seconds instead of one
     * so the repeat is not a rhythm, and a one pole smoothing on the way in so
     * the spectrum leans toward the low end like air round a canopy instead of
     * a flat shh. The smoothing costs a power factor of a/(2-a), so the 1.8
     * puts the level back where it was. Built once at attach, nothing per frame.
     */
    const wLen = Math.floor(ctx.sampleRate * 4);
    const wBuf = ctx.createBuffer(1, wLen, ctx.sampleRate);
    const wCh = wBuf.getChannelData(0);
    let ws = 97531;
    let wy = 0;
    for (let i = 0; i < wLen; i += 1) {
      ws = (ws * 1103515245 + 12345) & 0x7fffffff;
      wy += 0.25 * (((ws / 0x3fffffff) - 1.0) - wy);
      wCh[i] = wy * 1.8;
    }
    /* Seam: crossfade the last 20 ms into the first so the loop point has no
     * step in it, whatever the two ends happened to be. */
    const seam = Math.floor(ctx.sampleRate * 0.02);
    for (let i = 0; i < seam; i += 1) {
      const k = i / seam;
      wCh[i] = wCh[i] * k + wCh[wLen - seam + i] * (1 - k);
    }
    const noise = keep(ctx.createBufferSource());
    noise.buffer = wBuf;
    noise.loop = true;
    const nf = keep(ctx.createBiquadFilter());
    nf.type = 'lowpass';
    nf.frequency.value = 560;
    nf.Q.value = 0.5;
    const ng = keep(ctx.createGain());
    ng.gain.value = 0.0;
    noise.connect(nf);
    nf.connect(ng);
    ng.connect(windBus);
    noise.start();
    this.noiseGain = ng;

    /*
     * The binaural focus tone: one carrier per ear, differing by the beat
     * frequency, merged so the left oscillator reaches only the left channel
     * and the right only the right. That separation is the whole thing: a
     * monaural beat puts both carriers in both ears and each ear hears the
     * modulation, while a binaural beat gives each ear one steady tone and
     * neither ear hears any modulation at all.
     *
     * Note for anyone measuring this: the mono SUM of a binaural pair does
     * beat, because two carriers a few Hz apart added together are an
     * amplitude modulation at their difference by simple trigonometry. The
     * discriminator is per channel absence, not mono sum absence. The
     * derivation is in .loop/threshold-disputes.md entry 5.
     */
    const merger = keep(ctx.createChannelMerger(2));
    this.focusOscs = [];
    for (let e = 0; e < 2; e += 1) {
      const osc = keep(ctx.createOscillator());
      osc.type = 'sine';
      osc.frequency.value = FOCUS_CARRIER_HZ + (e === 1 ? FOCUS_BEAT_HZ : 0);
      const g = keep(ctx.createGain());
      g.gain.value = 0.5;
      osc.connect(g);
      g.connect(merger, 0, e);
      osc.start();
      this.focusOscs.push(osc);
    }
    merger.connect(focusBus);

    /*
     * One shot cues, pooled: a persistent oscillator and a persistent noise
     * chain, shared by the gate and graze clicks, the landing and takeoff
     * blips, the crash, and the menu's ui() taps. Nothing is created per
     * event, which is what A10 asks for by name.
     *
     * They go in AHEAD of the soft clip but not through a stem bus, because
     * a cue the player has turned down is a cue that costs them a race.
     */
    const cueOsc = keep(ctx.createOscillator());
    cueOsc.type = 'sine';
    cueOsc.frequency.value = 880;
    const cueGain = keep(ctx.createGain());
    cueGain.gain.value = 0;
    cueOsc.connect(cueGain);
    cueGain.connect(shaper);
    cueOsc.start();
    this.cueOsc = cueOsc;
    this.cueGain = cueGain;

    const crashSrc = keep(ctx.createBufferSource());
    crashSrc.buffer = buf;
    crashSrc.loop = true;
    const crashLp = keep(ctx.createBiquadFilter());
    crashLp.type = 'lowpass';
    crashLp.frequency.value = 1400;
    crashLp.Q.value = 1.1;
    const crashGain = keep(ctx.createGain());
    crashGain.gain.value = 0;
    crashSrc.connect(crashLp);
    crashLp.connect(crashGain);
    crashGain.connect(shaper);
    crashSrc.start();
    this.crashGain = crashGain;
    this.crashLp = crashLp;

    /* The bed. It brings its own nodes and counts them through keep. */
    this.music.attach(ctx, shaper, keep);
    this.music.setLevel(this.mix.music);
    this.applyBuses();
  }

  toggle() {
    if (!this.ctx) {
      this.start();
      return this.enabled;
    }
    this.enabled = !this.enabled;
    return this.enabled;
  }

  /*
   * A one shot cue. kind is 'crash', 'gate', 'clip', 'land' or 'takeoff'.
   * Safe to call before attach, and it creates no nodes: every cue is an
   * envelope on a voice that already exists. `level` is optional and only
   * the contact cues read it; see the note in the body.
   *
   * A cue also ducks the bed, which is what keeps it audible with everything
   * else at maximum.
   *
   * A menu kind ('select', 'back', 'move', 'adjust') is the UI's click, not
   * a cue: the game HUDs send 'select' for a kick off, overtime, a reset or
   * a goal against (ballhud, dogfighthud, ribbonhud), and it used to fall
   * through to the landing thump below (fun.md FUN-5).
   */
  event(kind, atTime, level) {
    if (UI_KINDS.has(kind)) {
      this.ui(kind);
      return;
    }
    if (!this.ctx || !this.cueGain) {
      return;
    }
    const fx = this.mix.effects;
    if (!(fx > 0)) {
      return;
    }
    const t = atTime == null ? this.ctx.currentTime : atTime;
    /*
     * `level` is how hard the thing that caused this cue actually was, 0
     * to 1, and it exists because the on-screen hit text is gone: the
     * sound is now the whole of what a pilot is told about a contact, so
     * it has to say how hard as well as that it happened. Absent, every
     * cue plays at its written level, which is what every caller outside
     * the contact path wants: a gate is a gate.
     *
     * The floor is deliberate. A cue scaled to nothing is a cue the
     * player will swear did not fire, and this one is carrying the
     * message on its own.
     */
    let lv = 1;
    if (level != null && level === level) {
      lv = level < 0 ? 0 : level > 1 ? 1 : level;
      lv = 0.42 + 0.58 * lv;
    }
    if (kind === 'crash') {
      const g = this.crashGain.gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(0.0001, t);
      /*
       * A crash is broadband and low, so it lands in the same 200 to 1800 Hz
       * region the motors own, which means ducking the motors also removes the
       * band the crash lives in. Measured at 0.85 the crash raised its own band
       * by 0.03 dB at maximum stems, and with the duck in place it read 0.81 dB
       * DOWN: the mix got quieter and nothing arrived. The cue has to carry the
       * level itself. The soft clip and MASTER_CEILING bound what this can do
       * to the true peak.
       */
      g.exponentialRampToValueAtTime(2.3 * lv * fx, t + 0.03);
      g.exponentialRampToValueAtTime(0.0001, t + 0.8);
      const f = this.crashLp.frequency;
      f.cancelScheduledValues(t);
      /* A thud, not a smack: the noise starts under 600 Hz and falls to 70, so
       * nothing above the motors' own band reaches the ear, and a harder hit
       * still opens the filter further and rings longer. The body is the
       * pooled cue oscillator dropped from 110 to 45 Hz, which is the weight. */
      f.setValueAtTime(240 + 200 * lv, t);
      f.exponentialRampToValueAtTime(65, t + 0.65);
      const bf = this.cueOsc.frequency;
      bf.cancelScheduledValues(t);
      bf.setValueAtTime(110, t);
      bf.exponentialRampToValueAtTime(45, t + 0.22);
      const bg = this.cueGain.gain;
      bg.cancelScheduledValues(t);
      bg.setValueAtTime(0.0001, t);
      bg.exponentialRampToValueAtTime(0.9 * lv * fx, t + 0.02);
      bg.exponentialRampToValueAtTime(0.0001, t + 0.55);
      /* The click cues lean on this filter's Q, so a crash states its own
       * rather than inheriting whatever the last click left. */
      this.crashLp.Q.cancelScheduledValues(t);
      this.crashLp.Q.setValueAtTime(0.7, t);
      /* Duck the MOTORS and the WIND, which are what mask a crash, and duck
       * them hard: a crash is the one moment the player must not miss. */
      this.duckFlight(t, 0.28, 0.5);
      this.music.duckNow(t, 0.25, 0.55);
      return;
    }
    if (kind === 'splash') {
      /*
       * Into the water: the slap of it, open at the top and shutting as the
       * water shuts over it, and under that the gulp, which goes down and comes
       * up again. On the crash's own two voices, and what is left of the motors
       * goes with it.
       */
      const g = this.crashGain.gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(0.0001, t);
      g.exponentialRampToValueAtTime(1.9 * lv * fx, t + 0.012);
      g.exponentialRampToValueAtTime(0.5 * lv * fx, t + 0.16);
      g.exponentialRampToValueAtTime(0.0001, t + 0.7 + 0.6 * lv);
      const f = this.crashLp.frequency;
      f.cancelScheduledValues(t);
      f.setValueAtTime(1500 + 2600 * lv, t);
      f.exponentialRampToValueAtTime(420, t + 0.3);
      f.exponentialRampToValueAtTime(140, t + 1.1);
      this.crashLp.Q.cancelScheduledValues(t);
      this.crashLp.Q.setValueAtTime(0.7, t);
      const bf = this.cueOsc.frequency;
      bf.cancelScheduledValues(t);
      bf.setValueAtTime(150, t);
      bf.exponentialRampToValueAtTime(52, t + 0.16);
      bf.exponentialRampToValueAtTime(120, t + 0.42);
      const bg = this.cueGain.gain;
      bg.cancelScheduledValues(t);
      bg.setValueAtTime(0.0001, t);
      bg.exponentialRampToValueAtTime(0.7 * lv * fx, t + 0.03);
      bg.exponentialRampToValueAtTime(0.0001, t + 0.5);
      this.duckFlight(t, 0.15, 0.6);
      return;
    }
    if (kind === 'gate' || kind === 'clip') {
      /*
       * The gate click, which the owner asked for by feel: a satisfying
       * click, not a beep. Two layers on the two pooled voices. The crash
       * chain plays a resonant knuckle of noise a few tens of milliseconds
       * long, and the cue oscillator drops through it like a tongue click.
       * 'clip', the frame graze penalty, is the same gesture an octave and
       * a half down with a duller filter: unmistakably the same family,
       * unmistakably not the reward.
       *
       * The click energy sits between 1 and 3 kHz, softened from 2 to 5 kHz, where the motors (capped
       * at 1 kHz) and the wind (lowpassed at 560 Hz) have nothing, which is
       * why it reads through a full throttle mix with a LIGHTER duck than
       * the old blip needed.
       */
      const gate = kind === 'gate';
      const nf = this.crashLp.frequency;
      nf.cancelScheduledValues(t);
      nf.setValueAtTime(gate ? 1800 : 600, t);
      this.crashLp.Q.cancelScheduledValues(t);
      this.crashLp.Q.setValueAtTime(gate ? 0.9 : 0.7, t);
      const ng = this.crashGain.gain;
      ng.cancelScheduledValues(t);
      ng.setValueAtTime(0.0001, t);
      ng.exponentialRampToValueAtTime((gate ? 0.9 : 0.8) * (gate ? 1 : lv) * fx, t + 0.009);
      ng.exponentialRampToValueAtTime(0.0001, t + (gate ? 0.12 : 0.2));
      const f = this.cueOsc.frequency;
      f.cancelScheduledValues(t);
      f.setValueAtTime(gate ? 900 : 240, t);
      f.exponentialRampToValueAtTime(gate ? 520 : 150, t + (gate ? 0.06 : 0.09));
      const g = this.cueGain.gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(0.0001, t);
      g.exponentialRampToValueAtTime((gate ? 0.55 : 0.5) * (gate ? 1 : lv) * fx, t + 0.01);
      g.exponentialRampToValueAtTime(0.0001, t + (gate ? 0.22 : 0.24));
      this.duckFlight(t, gate ? 0.55 : 0.5, gate ? 0.22 : 0.3);
      this.music.duckNow(t, gate ? 0.5 : 0.45, gate ? 0.25 : 0.3);
      return;
    }
    /*
     * THE THOCK. A landing and a take off used to be a pair of pitched blips,
     * which the owner heard as "boop bop" (2026-11-02) and asked to have a deep
     * thock. A thock is a knock on something heavy and hollow: a sine that
     * falls fast through a low octave, with a short dull knuckle of noise on
     * the front of it and no pitch to hum along to. The landing is the deepest,
     * the take off a size lighter and quicker, and 'select' (the career pick)
     * a small one. Same two pooled voices as every other cue, nothing created.
     * The noise is the crash chain's, opened to a few hundred Hz only.
     */
    let hz = 190;
    let hzEnd = 60;
    let dur = 0.3;
    let peak = 0.85;
    if (kind === 'takeoff') {
      hz = 230;
      hzEnd = 85;
      dur = 0.22;
      peak = 0.7;
    } else if (kind !== 'land') {
      hz = 300;
      hzEnd = 130;
      dur = 0.14;
      peak = 0.5;
    }
    const f = this.cueOsc.frequency;
    f.cancelScheduledValues(t);
    f.setValueAtTime(hz, t);
    f.exponentialRampToValueAtTime(hzEnd, t + dur * 0.55);
    const g = this.cueGain.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(0.0001, t);
    g.exponentialRampToValueAtTime(peak * fx, t + 0.007);
    g.exponentialRampToValueAtTime(0.0001, t + dur);
    const nf = this.crashLp.frequency;
    nf.cancelScheduledValues(t);
    nf.setValueAtTime(420, t);
    this.crashLp.Q.cancelScheduledValues(t);
    this.crashLp.Q.setValueAtTime(0.7, t);
    const ng = this.crashGain.gain;
    ng.cancelScheduledValues(t);
    ng.setValueAtTime(0.0001, t);
    ng.exponentialRampToValueAtTime(0.5 * peak * fx, t + 0.006);
    ng.exponentialRampToValueAtTime(0.0001, t + 0.05);
    this.duckFlight(t, 0.66, 0.26);
    this.music.duckNow(t, 0.6, 0.3);
  }

  /*
   * Menu sounds: the same click family as the gate, small and dry. kind is
   * 'move', 'adjust', 'select' or 'back'. Runs on the same two pooled cue
   * voices, so it creates nothing; it never ducks anything, because a menu
   * is not a race. Quiet by design: these are fingernail taps, and the row
   * under the pointer is the loudest thing a menu should ever say.
   */
  ui(kind) {
    const fx = this.mix.effects;
    if (!this.ctx || !this.cueGain || !this.enabled || !(fx > 0)) {
      return;
    }
    const t = this.ctx.currentTime;
    let oscHz = 1500;
    let oscTo = 0;
    let oscPeak = 0.075;
    let oscDur = 0.040;
    let nHz = 3000;
    let nPeak = 0.07;
    let nDur = 0.022;
    if (kind === 'select') {
      oscHz = 1100;
      oscTo = 700;
      oscPeak = 0.14;
      oscDur = 0.07;
      nHz = 2600;
      nPeak = 0.11;
      nDur = 0.034;
    } else if (kind === 'adjust') {
      oscHz = 1650;
      oscPeak = 0.09;
      oscDur = 0.045;
      nPeak = 0.08;
      nDur = 0.024;
    } else if (kind === 'back') {
      oscHz = 800;
      oscTo = 600;
      oscPeak = 0.10;
      oscDur = 0.06;
      nHz = 2200;
      nDur = 0.028;
    }
    const nf = this.crashLp.frequency;
    nf.cancelScheduledValues(t);
    nf.setValueAtTime(nHz, t);
    this.crashLp.Q.cancelScheduledValues(t);
    this.crashLp.Q.setValueAtTime(0.8, t);
    const ng = this.crashGain.gain;
    ng.cancelScheduledValues(t);
    ng.setValueAtTime(0.0001, t);
    ng.exponentialRampToValueAtTime(nPeak * fx, t + 0.006);
    ng.exponentialRampToValueAtTime(0.0001, t + nDur);
    const f = this.cueOsc.frequency;
    f.cancelScheduledValues(t);
    f.setValueAtTime(oscHz, t);
    if (oscTo > 0) {
      f.exponentialRampToValueAtTime(oscTo, t + oscDur * 0.6);
    }
    const g = this.cueGain.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(0.0001, t);
    g.exponentialRampToValueAtTime(oscPeak * fx, t + 0.008);
    g.exponentialRampToValueAtTime(0.0001, t + oscDur);
  }

  /*
   * Pull the motors and the wind down so a cue can be heard through them, then
   * let them back up. Depth and duration in the caller, because a crash needs
   * more than a gate does.
   */
  duckFlight(atTime, depth, seconds) {
    if (!this.flightDuck) {
      return;
    }
    duckParam(this.flightDuck.gain, atTime, depth, seconds, 0.010);
  }

  /* rpm is the four motor RPM values, speed is airspeed in m/s. atTime is
   * the context time to schedule at, for offline rendering; the live path
   * omits it and gets ctx.currentTime. */
  update(rpm, speed, atTime) {
    if (!this.ctx || !this.master) {
      return;
    }
    const t = atTime == null ? this.ctx.currentTime : atTime;
    /*
     * NOTHING IS SCHEDULED ON A CLOCK THAT HAS STOPPED.
     *
     * A Steam review of 2026-12-03: after nearly an hour in one session the
     * frame rate fell and kept falling until the sticks lagged, and leaving
     * to the title and coming back cured it. This was it. The browser
     * suspends a context for its own reasons (an output device changing or
     * sleeping, which a monitor's HDMI audio does, a sleep, a tab put away;
     * see wake), and a radio pilot makes no gesture to ask it back. Its
     * currentTime stops. Chromium drops an automation event from a param's
     * timeline only once the clock has run past it, so with the clock
     * stopped every setTargetAtTime below, thirteen a frame, stayed on its
     * timeline at the same instant, and each new one is inserted by a walk
     * along the ones already there. Measured headless in the real shell:
     * script time per frame 1.1 ms rising to 4.4 ms in eight minutes, with
     * setTargetAtTime alone 1.8 s of a 15 s profile, and none of it with the
     * clock running. A stopped context makes no sound, so there is nothing
     * to schedule; the first frame after it runs again sets every target
     * from where the flight is then. The same holds for a context that says
     * 'running' while its clock does not move, which is what a lost output
     * device can leave behind: a frame whose time is not past the last one
     * scheduled adds nothing the last one did not. That also skips the
     * frames an uncapped frame rate draws inside one 128 sample render
     * quantum, which all scheduled at the same instant anyway, so the most a
     * target waits is that quantum, under 3 ms. Only the live path: an
     * offline render passes atTime and its context reads 'suspended' until
     * it renders. scripts/audio-clock-check.js holds this.
     */
    const live = atTime == null;
    if (live && (this.ctx.state !== 'running' || !(t > this.liveT))) {
      if (!this.enabled) {
        this.music.pause();
      } else {
        this.music.tick(t);
      }
      return;
    }
    if (live) {
      this.liveT = t;
    }
    /*
     * MASTER_CEILING is headroom, and it is the number that makes A3's true
     * peak bar hold at every volume setting rather than only at the default.
     * Measured: with the soft clip saturating, the render's true peak in dBTP
     * comes out equal to the master gain in dB, so a master of 1.0 measures
     * 0.01 dBTP and a player on volume 10 clips a converter. 0.85 puts the
     * worst case at -1.41 dBTP, and the stem gains carry 1.5 dB more to keep
     * a normal flight render inside the -20 to -14 dBFS band.
     */
    const target = this.enabled ? this.level * MASTER_CEILING : 0.0;
    this.master.gain.setTargetAtTime(target, t, 0.05);
    if (!this.enabled) {
      this.music.pause();
      return;
    }
    let loudest = 0;
    /* The mean of the motors that are turning: see MOTOR_SPREAD_KEPT. */
    let turning = 0;
    let mean = 0;
    for (let m = 0; m < 4; m += 1) {
      if (rpm[m] >= MOTOR_MUTE_RPM) {
        turning += 1;
        mean += rpm[m];
      }
    }
    mean = turning > 0 ? mean / turning : 0;
    for (let m = 0; m < 4; m += 1) {
      const r = Math.max(0, rpm[m]);
      const node = this.motors[m];
      /*
       * A stopped motor is silent. Below MOTOR_MUTE_RPM the stem is faded out
       * rather than floored at 20 Hz, which is what put a -21.5 dBFS subsonic
       * drone under the title screen and on top of the bass line during every
       * spool down.
       */
      if (r < MOTOR_MUTE_RPM) {
        node.gain.gain.setTargetAtTime(0, t, 0.06);
        continue;
      }
      /* THE fundamental, straight off the shafts: no register correction and
       * no scale factor, so an octave of RPM is an octave of pitch everywhere
       * in the range. scripts/motor-voice-check.js asserts it against the RPM
       * it feeds in. Only the DIFFERENCE between the motors is turned down:
       * see MOTOR_SPREAD_KEPT. */
      const hz = ((mean + MOTOR_SPREAD_KEPT * (r - mean)) / 60) * TONES_PER_TURN;
      /* setTargetAtTime, not linearRamp: the ear hears a step in
       * frequency as a click, and the motors change fast. */
      node.osc.frequency.setTargetAtTime(hz, t, 0.012);
      node.lp1.frequency.setTargetAtTime(MOTOR_LP_BASE + MOTOR_LP_SHARE * hz, t, 0.03);
      /*
       * Loudness, LINEAR in RPM and gentle.
       *
       * A squared law swung the stem 11.6 dB across the throttle range, which
       * meant the thing the pilot flies on was being delivered mostly as volume
       * while the pitch cue, which is the informative one, rode underneath it.
       * So the pitch carries the information, over three octaves from idle to
       * flat out, and the level only has to agree with it: more throttle is
       * never quieter. To an ear (A weighted, motors alone, default levels,
       * flown on the real plant) it is about -32 in a hover and round a lap
       * and -31 flat out. It was -32, then -35 to -37, then -54.
       */
      const drive = Math.min(1, r / MOTOR_FULL_RPM);
      node.gain.gain.setTargetAtTime(MOTOR_GAIN_BASE + MOTOR_GAIN_RISE * drive, t, 0.03);
      /* What the prop wash under the wind is made of, all in by a hover. */
      const loud = Math.min(1, r / 9000);
      if (loud > loudest) {
        loudest = loud;
      }
    }
    /*
     * The wind, scaled by 1.41, which is 3.0 dB up.
     *
     * This file has said since round 11 that the shipping sims put the
     * motors just audible UNDER the wind. It has never been true here: on a
     * flight render the motor stem measured -18.45 dBFS against the wind's
     * -32.99, so the motors were fourteen and a half dB over the thing they
     * were supposed to be under. Four dB off the motors and three on to the
     * wind closes half of that. The rest is left for a round that can listen
     * to it, because the wind is broadband and raising it further is how a
     * mix gets hissy.
     */
    const rush = Math.min(1, speed / 32);
    /*
     * THE 0.085 IS THE AIR A FLYING QUAD SITS IN, NOT A HUM THE PAGE MAKES.
     *
     * It was an unconditional term, so the wind bed never went below it, and
     * with the motors muted it was the ONLY thing left in the graph. Measured
     * offline through this very class with the motors stopped and the
     * airspeed zero: -57.77 dBFS RMS at the default volume, and zeroing the
     * wind stem alone took the render to exact digital silence while zeroing
     * the motor stem changed nothing at all. So after the round that stopped
     * the motors droning on the results screen the owner still heard
     * something, "lower in pitch and quieter", and that is what it was: a
     * dead flat band of noise under a 900 Hz lowpass, running under the
     * title screen, under the results table and through every crash lockout,
     * never changing, which is exactly the kind of sound an ear locks on to.
     *
     * Stopped air is silent, for the same reason a stopped motor is. The
     * floor stays whenever anything is actually moving, which includes a
     * hover, where `loudest` is what carries the prop wash; it is gone only
     * when every motor is below MOTOR_MUTE_RPM and the craft is not moving
     * either. The 0.06 tau takes it down over about 200 ms rather than
     * cutting, the same way the motor stem goes.
     */
    const bed = loudest > 0 || rush > 0 ? 0.085 : 0;
    this.noiseGain.gain.setTargetAtTime(bed + 0.71 * rush * rush + 0.17 * loudest, t, 0.06);
    /* The bed. Ticked from here so a paused element is restarted while
     * the mix is live, and so the probe still exercises the same update. */
    this.music.tick(t);
  }
}
