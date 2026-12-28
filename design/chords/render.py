"""Render each loop in loops.json to an MP3, and write when each chord starts."""

import argparse
import json
import re
import subprocess
from pathlib import Path

import numpy as np
import vita
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, sosfilt

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / "local" / "chords"
SR = 44100
TAIL = 5  # seconds left for the last chord to ring out

# One entry per voice: the bass, then voices 1 to 4.
PAN = [0, -0.35, 0.3, -0.15, 0.25]
PAD_GAIN = [0.55, 0.5, 0.5, 0.5, 0.6]
PIANO_GAIN = [0.4, 0.5, 0.55, 0.62, 0.8]
LINGER = [0, 0, 1, 0.5, 2]  # how late each voice arrives, times the loop's linger
PAD_CUTOFF = [66, 76, 76, 76, 76]

PAD = dict(
    osc_1_on=1, osc_1_level=0.55, osc_1_unison_voices=5, osc_1_unison_detune=2.6,
    osc_1_stereo_spread=0.8, osc_1_random_phase=1, osc_1_destination=0,
    osc_2_on=1, osc_2_level=0.35, osc_2_unison_voices=3, osc_2_unison_detune=1.8,
    osc_2_tune=0.05, osc_2_random_phase=1, osc_2_destination=0,
    filter_1_on=1, filter_1_resonance=0.12, filter_1_drive=3, filter_1_keytrack=0.45,
    env_1_attack=0.85, env_1_decay=1.2, env_1_sustain=0.85, env_1_release=1.15,
    env_2_attack=1.1, env_2_decay=1.45, env_2_sustain=0.45, env_2_release=1.2,
    lfo_1_sync=0, lfo_1_frequency=-3.1,
)  # fmt: skip


def band(x, freq, kind, order=2):
    return sosfilt(butter(order, freq, kind, fs=SR, output="sos"), x)


def level(x, rms):
    now = np.sqrt((x**2).mean())
    return x * (rms / now) if now > 0 else x


class Pad:
    def __init__(self):
        self.synth = vita.Synth()
        self.synth.set_sample_rate(SR)
        self.controls = self.synth.get_controls()
        for name, value in PAD.items():
            self.controls[name].set(value)
        for i, (source, amount) in enumerate([("env_2", 0.16), ("lfo_1", 0.05)], 1):
            self.synth.connect_modulation(source, "filter_1_cutoff")
            self.controls[f"modulation_{i}_amount"].set(amount)

    def note(self, midi, seconds, cutoff, longest):
        self.controls["filter_1_cutoff"].set(cutoff)
        return self.synth.render(midi, 0.7, seconds + 0.12, min(seconds + TAIL, longest))


class Piano:
    def __init__(self, folder):
        self.files = {}
        for file in Path(folder).glob("*.wav"):
            if match := re.match(r"A_(\d+)", file.name):
                self.files[int(match[1])] = file
        if not self.files:
            raise SystemExit(f"No jRhodes3d samples in {folder}")

    def note(self, midi, seconds):
        nearest = min(self.files, key=lambda n: abs(n - midi))
        rate, x = wavfile.read(self.files[nearest])
        if x.dtype.kind == "i":
            x = x / np.iinfo(x.dtype).max
        if x.ndim == 1:
            x = np.stack([x, x], 1)
        at = np.arange(0, len(x) - 1, 2 ** ((midi - nearest) / 12) * rate / SR)
        x = np.stack([np.interp(at, np.arange(len(x)), x[:, side]) for side in (0, 1)])
        end = int(seconds * SR)
        if end < x.shape[1]:
            x[:, end:] *= np.exp(-np.arange(x.shape[1] - end) / SR / 0.18)
        return x


def worn_amp(x):
    """Lift the bark above 900 Hz, then overdrive it gently and unevenly."""
    if not x.any():
        return x
    x = level(x + band(x, 900, "high", 1) * 2.2, 1)
    x = np.tanh(x * 0.55 + 0.18) - np.tanh(0.18)
    return band(band(x, 35, "high"), 6500, "low", 1)


def tape(x, drift, rng):
    """Slow pitch drift in cents, then soft saturation."""
    n = x.shape[1]
    t = np.arange(n) / SR
    points = np.arange(0, t[-1] + 2, 0.9)
    wander = np.interp(t, points, np.cumsum(rng.standard_normal(len(points)) * 0.35) * 0.25)
    cents = drift * (
        3.2 * np.sin(2 * np.pi * 0.43 * t)
        + 1.2 * np.sin(2 * np.pi * 1.7 * t + 1)
        + 3 * np.clip(wander, -1.5, 1.5)
    )
    at = np.cumsum(2 ** (cents / 1200))
    x = np.stack([np.interp(at - at[0], np.arange(n), side, right=0) for side in x])
    return np.tanh(x * 1.6) / 1.6


def reverb(x, rng, seconds=5.5):
    """A room made of decaying noise, with the highs dying first."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    room = np.zeros((2, n))
    for low, high, decay in [(90, 400, 4.2), (400, 1500, 3.6), (1500, 4000, 2.2), (4000, 9000, 1)]:
        room += band(rng.standard_normal((2, n)), [low, high], "band") * 10 ** (-3 * t / decay)
    room = np.pad(room * np.minimum(1, t / 0.05), ((0, 0), (int(0.03 * SR), 0)))
    room /= np.sqrt((room**2).sum(1, keepdims=True))
    return np.stack([fftconvolve(band(a, 160, "high"), b)[: x.shape[1]] for a, b in zip(x, room)])


def add(mix, x, start, gain, pan):
    i = int(start * SR)
    x = x[:, : mix.shape[1] - i]
    angle = (pan + 1) * np.pi / 4
    sides = np.array([[np.cos(angle)], [np.sin(angle)]])
    mix[:, i : i + x.shape[1]] += x * sides * gain * 1.41


def render(name, loop, pad, piano):
    rng = np.random.default_rng(5)
    beat = 60 / loop["bpm"]
    chords = [chord for p in loop["passes"] for chord in p]
    ends = np.cumsum([beats * beat for *_, beats in chords]).tolist()
    starts = [0, *ends[:-1]]
    total = ends[-1] + TAIL
    pads = np.zeros((2, int(total * SR)))
    pianos = pads.copy()

    for voice in range(5):
        notes = [[bass, *upper][voice] for _, bass, upper, _ in chords]
        i = 0
        while i < len(notes):
            last = i  # a voice that doesn't move is held, not struck again
            while last + 1 < len(notes) and notes[last + 1] == notes[i]:
                last += 1
            late = loop.get("linger", 0) * beat * LINGER[voice] if i else 0
            start = starts[i] + late
            if loop["sound"] != "piano":
                x = pad.note(notes[i], ends[last] - start, PAD_CUTOFF[voice], total - start)
                add(pads, x, start, PAD_GAIN[voice], PAN[voice])
            if loop["sound"] != "pad":  # a piano note dies away, so it repeats softly
                for k in range(i, last + 1):
                    x = piano.note(notes[i], ends[k] - starts[k] + 0.15)
                    gain = PIANO_GAIN[voice] * (1 if k == i else 0.6) * rng.uniform(0.9, 1.05)
                    strum = 0.014 * voice + rng.uniform(0, 0.012)
                    add(pianos, x, starts[k] + (late if k == i else 0) + strum, gain, PAN[voice])
            i = last + 1

    x = {
        "pad": lambda: level(pads, 0.1),
        "piano": lambda: level(worn_amp(pianos), 0.1),
        "both": lambda: level(worn_amp(pianos), 0.085) + level(pads, 0.055),
    }[loop["sound"]]()
    x = tape(x, loop.get("drift", 0.8), rng)
    x = x + reverb(x, rng) * 0.42
    x = band(band(x, 28, "high"), 9500, "low", 1)
    t = np.arange(x.shape[1]) / SR
    x *= np.minimum(1, t / 0.02) * np.clip((total - t) / 3.5, 0, 1)
    x *= 10 ** (-1.5 / 20) / abs(x).max()

    wav = OUT / f"{name}.wav"
    wavfile.write(wav, SR, (x.T * 32767).astype("int16"))
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-af", "loudnorm=I=-17:TP=-1.5:LRA=11"]
        + ["-ar", str(SR), "-b:a", "256k", OUT / f"{name}.mp3"],
        check=True,
    )
    wav.unlink()
    (OUT / f"{name}-times.json").write_text(json.dumps([*starts, ends[-1]]))
    print(f"{name}: {total:.0f} s")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("samples", help="folder of jRhodes3d WAVs")
    parser.add_argument("--only", default="", help="part of a clip's name")
    args = parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    pad, piano = Pad(), Piano(args.samples)
    for name, loop in json.loads((HERE / "loops.json").read_text()).items():
        if args.only in name:
            render(name, loop, pad, piano)
