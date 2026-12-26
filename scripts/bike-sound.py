#!/usr/bin/env python3
"""
bike-sound.py: the one file a downhill bike is heard from.

    python3 -I scripts/bike-sound.py FOLDER

FOLDER holds the seven recordings NOTICE names under "The downhill bike",
each as its number on freesound.org (321851.mp3 and so on). They are cut,
levelled and laid end to end into assets/bike/ride.mp3, and the places of the
pieces are printed as src/game/ridesound.js has them. Needs numpy and ffmpeg,
once, here: nothing in the game reads this.

THE HUB is not a loop of a wheel turning, because a wheel that is slowing down
cannot go round in a loop. It is seven real clicks of one laid out as evenly as
a hub's teeth lie, at three speeds, and the game goes from one to the next and
bends each a little: at a walk they are clicks, at a race's speed a buzz.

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
OUT = os.path.join(HERE, 'assets', 'bike', 'ride.mp3')
# clicks a second in each of the hub's three pieces: 48 to a turn of a wheel
# 2.3 m round, at 3, 6.5 and 13.5 m/s
HUB = (62, 136, 282)


def read(folder, name, a, b, extra='anull'):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(folder, name + '.mp3'), '-af', extra, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], check=True, capture_output=True).stdout
    d = np.frombuffer(raw, 'f4').astype(float)
    return d[int(a * SR):int(b * SR)].copy()


def faded(x, a=0.002, b=0.03):
    n, m = int(a * SR), int(b * SR)
    x[:n] *= np.linspace(0, 1, n)
    x[-m:] *= np.linspace(1, 0, m)
    return x


def level(x, rms):
    return x * (10 ** (rms / 20) / np.sqrt((x ** 2).mean()))


def even(x, by=0.75):
    """Loud and quiet stretches brought most of the way to one level, so a
    loop does not swell and sink at the same place each time round."""
    n = int(0.35 * SR)
    e = np.sqrt(np.convolve(np.pad(x * x, n, 'reflect'), np.hanning(2 * n + 1) / n, 'same')[n:-n])
    return x * (np.sqrt((x ** 2).mean()) / np.maximum(e, 1e-6)) ** by


def around(x, over=0.5):
    """The end run into the beginning."""
    m = int(over * SR)
    u = np.linspace(0, 1, m)
    x[:m] = x[:m] * np.sqrt(u) + x[-m:] * np.sqrt(1 - u)
    return x[:-m]


def clicks(folder):
    x = read(folder, '494328', 2.5, 7.5, 'highpass=f=900')
    e = np.convolve(np.abs(x), np.ones(22) / 22, 'same')
    found = []
    i = SR // 10
    while i < len(e) - SR // 10:
        if e[i] > 0.11:
            j = i + int(e[i:i + 200].argmax())
            # one that stands alone, so that it is a click and not two
            if e[j - 700:j - 150].max() < 0.05 and e[j + 700:j + 1000].max() < 0.05:
                y = faded(x[j - 60:j + 700].copy(), 0.0008, 0.011)
                found.append(y / np.sqrt((y ** 2).sum()))
            i = j + 700
        i += 1
    return found[:7]


def hub(kinds, rate, secs, dice):
    n = round(secs * rate)
    L = int(n / rate * SR)
    out = np.zeros(L)
    for i in range(n):
        y = kinds[int(dice.integers(len(kinds)))]
        k = (int((i / rate + dice.normal() * 0.00025) * SR) + np.arange(len(y))) % L
        out[k] += y * (0.8 + 0.4 * dice.random())
    return out


def main(folder):
    dice = np.random.default_rng(7)
    pieces = [
        # a mountain bike on a gravel trail, crunching
        ('loose', level(around(even(read(folder, '321851', 93.5, 101, 'highpass=f=70'))), -20), True),
        # tyres on a dirt road, close to: earth with a stone in it now and then
        ('earth', level(around(even(read(folder, '524115', 101, 108.5, 'highpass=f=80,equalizer=f=2000:t=q:w=1:g=-4'))), -20), True),
        # out over cobbles, the microphones on the frame: the frame is most of
        # it, so the tyre is brought up to meet it
        ('cobble', level(around(even(read(folder, '243719', 2, 8.3, 'highpass=f=75,equalizer=f=125:t=q:w=1:g=-4,highshelf=f=900:g=9'))), -20), True),
        # a back wheel held on a dirt road
        ('skid', level(around(even(read(folder, '524276', 4.2, 5.75, 'highpass=f=90')), 0.3), -20), True),
        # a disc going round between its pads
        ('brake', level(around(even(read(folder, '791905', 4.4, 7.6, 'highpass=f=700')), 0.4), -22), True),
    ]
    kinds = clicks(folder)
    print(len(kinds), 'clicks')
    for i, rate in enumerate(HUB):
        pieces.append((f'hub{i}', level(hub(kinds, rate, 1.6, dice), -24), True))
    # a chain, thrown against what it hangs beside
    for i, t in enumerate((0.735, 1.975, 2.925, 3.715)):
        pieces.append((f'slap{i}', level(faded(read(folder, '571321', t, t + 0.13), 0.001, 0.06), -18), False))
    line = [np.zeros(int(GAP * SR))]
    at = len(line[0])
    for name, x, goes in pieces:
        p = round(PAD * SR)
        if goes:
            x = np.concatenate([x[-p:], x, x[:p]])
        start = at / SR + (PAD if goes else 0)
        print(f"  {name}: [{start:.5f}, {len(x) / SR - (2 * PAD if goes else 0):.5f}],")
        line += [x, np.zeros(int(GAP * SR))]
        at += len(x) + len(line[-1])
    y = np.concatenate(line)
    y = np.where(np.abs(y) > 0.7, np.sign(y) * (0.7 + 0.28 * np.tanh((np.abs(y) - 0.7) / 0.28)), y)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-codec:a', 'libmp3lame', '-b:a', '64k', '-map_metadata', '-1', OUT], input=y.astype('f4').tobytes(), check=True)
    print(f'{len(y) / SR:.1f} s, {os.path.getsize(OUT)} bytes')


main(sys.argv[1])
