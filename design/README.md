# Design

Designs for the [Melodics](melodics.md) and [Chords](chords.md) tabs, with a mock of Chords
and the code that makes a clip of each of its ideas.

| Folder | Holds |
| --- | --- |
| `mock/` | The Chords page, at phone width. The scripts below draw it |
| `chords/` | The four Chords clips |

They write their clips and stills to `local/`, which is never committed.

## Chords clips

- `loops.json`: the loops. Each chord is `[name, bass, [voice 1..4], beats]`, in
  MIDI notes, low to high. A clip plays its `passes` in order.
- `render.py`: plays a loop on a synth pad, an electric piano or both, with tape
  drift and reverb.
- `shoot.js`: draws the mock once per chord, plus the four stills.
- `film.py`: puts the playhead over those pictures and adds the sound.

You need Python 3, Node with Playwright and Chromium, and ffmpeg. `--only` with
part of a clip's name makes just that one in the two Python scripts.

```sh
cd chords
pip install -r requirements.txt
python render.py path/to/jRhodes3d/wavs
node shoot.js
python film.py
```

The electric piano is [jRhodes3d](https://github.com/sfzinstruments/jlearman.jRhodes3d)
by Jeffrey Learman, CC BY 4.0. Its samples aren't included. `render.py` reads WAVs
with names like `A_055__G3_4-ST.wav`, where the number is the MIDI note.
