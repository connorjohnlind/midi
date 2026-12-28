"""Move a playhead over the frames from shoot.js and add the sound from render.py."""

import argparse
import json
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parents[2] / "local" / "chords"
FPS = 15
SCALE = 2  # deviceScaleFactor in shoot.js
RING = 4  # seconds shown after the last chord ends


def film(name, frames):
    times = json.loads((OUT / f"{name}-times.json").read_text())
    images = [np.asarray(Image.open(OUT / f["file"]).convert("RGB")) for f in frames]
    height, width, _ = images[0].shape
    encoder = subprocess.Popen(
        ["ffmpeg", "-y", "-loglevel", "error"]
        + ["-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{width}x{height}", "-r", str(FPS), "-i", "-"]
        + ["-i", OUT / f"{name}.mp3"]
        + ["-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p"]
        + ["-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart", OUT / f"{name}.mp4"],
        stdin=subprocess.PIPE,
    )
    chord = 0
    for i in range(int((times[-1] + RING) * FPS)):
        t = i / FPS
        while chord + 1 < len(frames) and t >= times[chord + 1]:
            chord += 1
        frame = frames[chord]
        left, column = frame["column"]
        done = min(1, (t - times[chord]) / (times[chord + 1] - times[chord]))
        x = int((left + column * done) * SCALE)
        top = int((frame["top"] + 38) * SCALE)  # below the chord names
        bottom = int((frame["top"] + frame["height"]) * SCALE) - 4
        image = images[chord].copy()
        line = image[top:bottom, x - 1 : x + 2]
        line[:] = line * 0.25 + 190
        encoder.stdin.write(image.tobytes())
    encoder.stdin.close()
    if encoder.wait():
        raise SystemExit(f"ffmpeg failed on {name}")
    print(name)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--only", default="", help="part of a clip's name")
    args = parser.parse_args()
    for name, frames in json.loads((OUT / "frames.json").read_text()).items():
        if args.only in name:
            film(name, frames)
