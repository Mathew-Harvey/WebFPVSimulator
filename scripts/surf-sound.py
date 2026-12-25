#!/usr/bin/env python3
"""
surf-sound.py: the two files the big wave is heard from.

    python3 -I scripts/surf-sound.py FOLDER

FOLDER holds the recordings NOTICE names, each as its number on freesound.org
(376794.mp3 and so on). They are cut, levelled and laid end to end into
assets/surf/sea.mp3, and whoever is out there with a surfer, the ski that tows
them in and the boats' horns and people, into assets/surf/folk.mp3. The places
of the pieces are printed as src/game/surfsound.js has them. Needs numpy, scipy and ffmpeg, once, here:
nothing in the game reads this.

What goes round is laid with its own end before it and its own beginning after
it, as in crowd-sound.py, whose way of doing it this is.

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
from scipy.ndimage import uniform_filter1d
from scipy.signal import butter, sosfilt

SR = 44100
PAD = 0.12
GAP = 0.08
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(HERE, 'assets', 'surf')

# A stretch of lip coming down, six real ones, and none of them twice running:
# [recording, from, seconds]. Bright ones on rock, and deep ones on a wall.
BREAKS = [
    ('376794', 25.42, 3.5), ('376794', 45.5, 3.3), ('384360', 87.5, 3.3),
    ('384359', 33.9, 3.0), ('376794', 40.1, 3.0), ('384359', 68.3, 3.3),
]

# Boats that sound off for a good one, and the people on them: [recording,
# from, seconds, how quickly it comes up].
FOLK = [
    ('horn0', '441223', 16.7, 2.3, 0.03), ('horn1', '162350', 8.55, 3.1, 0.03), ('horn2', '441223', 10.0, 1.2, 0.03),
    ('cheer0', '264377', 9.3, 3.4, 0.16), ('cheer1', '264377', 1.2, 3.0, 0.16), ('cheer2', '264377', 14.6, 3.4, 0.16),
]


def read(folder, name, a, b):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(folder, name + '.mp3'), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], check=True, capture_output=True).stdout
    d = np.frombuffer(raw, 'f4').astype(float)
    # the wind in a microphone and the hum of a road are not the sea
    return sosfilt(butter(2, 32, 'high', fs=SR, output='sos'), d)[int(a * SR):int(b * SR)].copy()


def level(x, rms):
    return x * (10 ** (rms / 20) / np.sqrt((x ** 2).mean()))


def even(x, most):
    """The slow ups and downs of a thing that is to go round, taken out as far
    as `most` of them, for it is the game that says how loud the wave is."""
    e = np.sqrt(uniform_filter1d(x ** 2, int(0.5 * SR), mode='wrap'))
    return x * (e.mean() / e) ** most


def round_(x, run=0.9):
    """The end run into the beginning."""
    m = int(run * SR)
    u = np.linspace(0, 1, m)
    x[:m] = x[:m] * np.sqrt(u) + x[-m:] * np.sqrt(1 - u)
    return x[:-m]


def sea(folder):
    pieces = []
    # broken water, tons of it, that never stops: two shores at once, one with
    # the weight and one with the top
    n = 8.9
    a = level(read(folder, '384360', 39, 39 + n), -20)
    b = level(read(folder, '412308', 127, 127 + n), -20)
    c = level(read(folder, '384359', 0.2, 0.2 + n), -20)
    pieces.append(('roar', level(even(round_(a + 0.9 * b + 0.7 * c), 0.8), -19), True))
    # the foam that is left, and the spray of a lip: the top of a long flat shore
    f = sosfilt(butter(2, 1300, 'high', fs=SR, output='sos'), read(folder, '372181', 20.5, 26.4))
    pieces.append(('foam', level(even(round_(f), 0.7), -21), True))
    # under it: a real head under real water, which hears nothing over the
    # middle of a piano
    u = read(folder, '261002', 60, 67.9)
    pieces.append(('under', level(even(round_(u), 0.6), -19), True))
    for i, (name, at, secs) in enumerate(BREAKS):
        x = level(read(folder, name, at, at + secs), -20)
        k = int(0.012 * SR)
        m = int(0.9 * SR)
        x[:k] *= np.linspace(0, 1, k)
        x[-m:] *= np.linspace(1, 0, m) ** 1.5
        # as loud as one another where they are loudest
        top = np.sqrt(uniform_filter1d(x ** 2, int(0.3 * SR))).max()
        pieces.append((f'break{i}', x * (10 ** (-12 / 20) / top), False))
    write('sea.mp3', pieces)


def folk(folder):
    # a ski under load, one long steady pull of it
    s = read(folder, '212441', 7.4, 10.9)
    pieces = [('ski', level(even(round_(s, 0.7), 0.9), -19), True)]
    for name, rec, at, secs, up in FOLK:
        x = level(read(folder, rec, at, at + secs), -20)
        k = int(up * SR)
        m = int(0.45 * secs * SR)
        x[:k] *= np.linspace(0, 1, k)
        x[-m:] *= np.linspace(1, 0, m) ** 1.4
        top = np.sqrt(uniform_filter1d(x ** 2, int(0.3 * SR))).max()
        pieces.append((name, x * (10 ** (-14 / 20) / top), False))
    write('folk.mp3', pieces)


def write(file, pieces):
    print(file)
    out = os.path.join(OUT, file)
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
    y = np.where(np.abs(y) > 0.7, np.sign(y) * (0.7 + 0.28 * np.tanh((np.abs(y) - 0.7) / 0.28)), y)
    os.makedirs(OUT, exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-codec:a', 'libmp3lame', '-b:a', '64k', '-map_metadata', '-1', out], input=y.astype('f4').tobytes(), check=True)
    print(f'{len(y) / SR:.1f} s, {os.path.getsize(out)} bytes')


sea(sys.argv[1])
folk(sys.argv[1])
