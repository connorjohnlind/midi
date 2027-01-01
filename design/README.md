# Design

**On every tab the left side is a standard canvas that stays the same. The right side
holds different workflows that paint onto it.**

| Tab | Canvas |
| --- | --- |
| Drums | Rows of steps with no fixed instrument |
| Bass | The notes it rests on with their chords, one bar as a piano roll, and a row of steps for the kick and the bass |
| Melodics | An overview of every line, one bar of the chosen line as a piano roll, and a row of steps for each line |
| Chords | The chord chart over three pianos of 25 keys |

- **Opening a page never changes the canvas.** It shows what is heard, whichever page is open.
- **The canvas can show and edit whatever a page makes.** When it can't, change the canvas for every page.
- **A new idea is one more page to explore.** It doesn't replace the others.
- **No menus between you and the music.** Choices stay visible, one tap away. Settings can use menus.
- **Each tab stands alone.** Make one part, record it into the box, and move on.

Designs for the [Bass](bass.md), [Melodics](melodics.md) and [Chords](chords.md) tabs, with a mock of Chords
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
