# Design

**On every tab the left side is a standard canvas that stays the same. The right side
holds different workflows that paint onto it.**

| Tab | Canvas |
| --- | --- |
| Drums | Rows of steps with no fixed instrument |
| Bass | The notes it rests on with their chords, one bar as a piano roll, and a row of steps for the kick and the bass |
| Chords | The chord chart over three pianos of 25 keys, and the notes of the Bass tab |
| Melody | An overview of every line, one bar of the chosen line as a piano roll, and a row of steps for each line |

- **Opening a page never changes the canvas.** It shows what is heard, whichever page is open.
- **The canvas can show and edit whatever a page makes.** When it can't, change the canvas for every page.
- **A new idea is one more page to explore.** It doesn't replace the others.
- **On a phone, a half fits the screen and waits for a tap.** Until then a finger on it only scrolls the page (`Half.tsx`). One thing scrolls in it, never a list inside a list.
- **No menus between you and the music.** Choices stay visible, one tap away. Settings can use menus.
- **The 16 tracks are in one place.** The last row of every page chooses a track on Drums and a channel on the other tabs, and each tab has its own device.
- **Chords look the same everywhere.** Every chart is a row of `ChordCell` from `packages/ui`: the name on two lines, the open one tinted.
- **A tab never changes what another one wrote.** Where two don't fit, both say so and you choose.
- **Each tab stands alone.** Make one part, record it into the box, and move on.

- **No list ends at its obvious choices.** The plain ones come first, and then it goes on into the strange. What two lists share can be in both.

[Ideas](ideas.md) has the rules behind the lists. Designs for the [Bass](bass.md), [Chords](chords.md) and [Melody](melody.md) tabs, with a mock of Chords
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
