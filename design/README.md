# Design

Designs for the two tabs that come next, [Melodics](melodics.md) and
[Chords](chords.md), with the mocks and the code behind the clips on
https://midi.connorlind.com/preview.html.

| Folder | Holds |
| --- | --- |
| `mock/` | A page for each tab, at phone width. The scripts below draw them |
| `melodics/` | The tab's rules, with tests, and the five Melodics clips |
| `chords/` | The four Chords clips |

The published clips and stills are in `apps/drum-pad/public/preview/`. Both
scripts write to `local/`, so copy a file over to replace one.

## Melodics clips

- `lanes.js`: the rules, as pure functions. `node --test` checks them.
- `clips.js`: what each clip plays and which knob moves.
- `synth.csd`: the sounds, in Csound.
- `render.js`: plays, films and joins them.

You need Node with Playwright and Chromium, Csound and ffmpeg. Add clip names to
make only those, such as `polymeter`.

```sh
node melodics/render.js
```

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
