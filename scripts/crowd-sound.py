#!/usr/bin/env python3
"""
crowd-sound.py: the one file the downhill crowd is heard from.

    python3 -I scripts/crowd-sound.py FOLDER

FOLDER holds the six recordings NOTICE names, each as its number on
freesound.org (264377.mp3 and so on). They are cut, levelled and laid end to
end into assets/crowd/trackside.mp3, and the places of the pieces are printed
as src/game/ridecrowd.js has them. Needs numpy and ffmpeg, once, here: nothing
in the game reads this.

A piece that goes round is laid with its own end before it and its own
beginning after it, so a player that decodes the file a few hundredths of a
second early or late still goes round without a tick.

This file is part of WebFPVSimulator.

WebFPVSimulator is free software: you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation, either version 3 of the License, or (at
your option) any later version.

WebFPVSimulator is distributed in the hope that it will be useful, but
WITHOUT ANY WARRANTY, without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU
General Public License for more details.

You should have received a copy of the GNU General Public License
along with WebFPVSimulator. If not, see <https://www.gnu.org/licenses/>.
"""
import os
import subprocess
import sys

import numpy as np

SR = 44100
PAD = 0.12
GAP = 0.08
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, 'assets', 'crowd', 'trackside.mp3')


def read(folder, name, a, b, extra=''):
    f = ['-af', extra] if extra else []
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(folder, name + '.mp3'), *f, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], check=True, capture_output=True).stdout
    d = np.frombuffer(raw, 'f4').astype(float)
    return d[int(a * SR):int(b * SR)].copy()


def faded(x, a=0.004, b=0.03):
    n, m = int(a * SR), int(b * SR)
    x[:n] *= np.linspace(0, 1, n)
    x[-m:] *= np.linspace(1, 0, m)
    return x


def at_rate(x, r):
    return np.interp(np.arange(0, len(x) - 1, r), np.arange(len(x)), x)


def level(x, rms):
    return x * (10 ** (rms / 20) / np.sqrt((x ** 2).mean()))


def main(folder):
    pieces = []
    # twenty people cheering wildly, going round: ten seconds of the middle,
    # the end of it run into the beginning
    c = read(folder, '264377', 9.6, 20.4, 'highpass=f=190,highpass=f=190,equalizer=f=520:t=q:w=1:g=-3')
    m = int(0.8 * SR)
    u = np.linspace(0, 1, m)
    c[:m] = c[:m] * np.sqrt(u) + c[-m:] * np.sqrt(1 - u)
    pieces.append(('cheer', level(c[:-m], -19), True))
    # bells in the hand: one shaken hard, a bigger one shaken slower, and one
    # that is struck, on a loop of their own
    n = int(6.4 * SR)
    b = np.zeros(n)
    shakes = [read(folder, '213125', *s) for s in ((2.62, 3.62), (4.68, 5.66), (6.32, 7.3), (0.36, 1.34))]
    strikes = [read(folder, '846888', *s) for s in ((1.83, 2.5), (2.91, 3.06), (6.4, 6.66), (7.21, 7.42))]

    def lay(x, t, g, r):
        y = faded(at_rate(x, r)) * g
        k = (int(t * SR) + np.arange(len(y))) % n
        b[k] += y
    for t, k in ((0, 0), (0.98, 1), (1.95, 2), (3.35, 3), (4.32, 0), (5.3, 1)):
        lay(shakes[k], t, 1.0, 1.0)
    for t, k in ((0.5, 1), (1.75, 2), (3.0, 0), (4.25, 1), (5.4, 2)):
        lay(shakes[k], t, 0.8, 0.79)
    for t, k in ((0.2, 0), (0.55, 1), (0.9, 0), (2.4, 2), (2.72, 1), (3.05, 0), (4.6, 0), (4.95, 1), (5.3, 2), (5.65, 0)):
        lay(strikes[k], t, 1.1, 1.34)
    pieces.append(('bells', level(b, -22), True))
    # a bigger crowd letting go at once: a jump cleared, and the line
    r = read(folder, '365132', 0.55, 6.6, 'highpass=f=190')
    pieces.append(('roar', level(faded(r, 0.12, 1.4), -18), False))
    # an air horn from its can, the kind that is let off at every race, and
    # the hooters that go with it
    pieces.append(('horn', level(faded(read(folder, '78251', 1.05, 2.42, 'highpass=f=250')), -17), False))
    pieces.append(('hoot', level(faded(read(folder, '554508', 6.4, 7.38, 'highpass=f=250')), -17), False))
    pieces.append(('toot', level(faded(read(folder, '554508', 3.95, 4.75, 'highpass=f=250')), -17), False))
    line = [np.zeros(int(GAP * SR))]
    at = len(line[0])
    for name, x, goes in pieces:
        p = int(PAD * SR)
        if goes:
            x = np.concatenate([x[-p:], x, x[:p]])
        start = at / SR + (PAD if goes else 0)
        print(f"  {name}: [{start:.3f}, {len(x) / SR - (2 * PAD if goes else 0):.3f}],")
        line += [x, np.zeros(int(GAP * SR))]
        at += len(x) + len(line[-1])
    y = np.concatenate(line)
    # nothing over the top: a bell's first edge is rounded, not cut
    y = np.where(np.abs(y) > 0.7, np.sign(y) * (0.7 + 0.28 * np.tanh((np.abs(y) - 0.7) / 0.28)), y)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-codec:a', 'libmp3lame', '-b:a', '64k', '-map_metadata', '-1', OUT], input=y.astype('f4').tobytes(), check=True)
    print(f'{len(y) / SR:.1f} s, {os.path.getsize(OUT)} bytes')


main(sys.argv[1])
