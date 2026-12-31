# Melodics tab

The **Melodics** tab plays lines that evolve. The app has three tabs: Drums, Melodics and [Chords](chords.md).

The rules are in [`lanes.ts`](../packages/midi/src/engine/lanes.ts), and [`melodics.ts`](../packages/midi/src/engine/melodics.ts) plays them. [Five clips](README.md) demonstrate them.

## Goal

A sequencer for lines that evolve, in the way modular and generative setups do. It doesn't write tunes. You start with a handful of notes, and the interest comes from how a few simple loops run against each other and how slowly you change them.

- **Little material.** Two to five notes are usually enough. One of them is home and the others visit.
- **Rules, not surprises.** Everything repeats exactly unless you ask it to change. Randomness only fills the row at the start and, if you turn it up, rewrites one note at a time.
- **Taking away as well as adding.** The same row sounds different depending on which of its steps you let through.
- **No styles or presets.** Every control is a process with a range.
- **Sixteen knobs.** It works on the phone's screen alone, and a 16-knob MIDI controller can play it if you have one.

## The processes, and where they come from

| Process | Known from | Here |
| --- | --- | --- |
| Pitch, rhythm, accent, slide and octave each loop at their own length | Kria | Lanes, set by Polymeter |
| The same row, heard through different gates | Buchla-style and minimalist sequencing | Density, Shift, Drop |
| Reading a row in another order | Metropolix play orders, Cartesian sequencers | Order |
| Pitches entered apart from timing, so a rest doesn't use up a note | TB-303 | The "Notes move" switch |
| A slow row that transposes a fast one | Berlin-school sequencing | Transpose and Pace |
| A loop that rewrites itself one step at a time, or locks | Turing Machine | Mutate |
| Removing notes from the scale until only the root is left | Marbles | Chords |
| Two parts from one pattern, offset or interlocked | Phase and process music | Line B linked to line A |

## How it works

### Lanes

A line is five loops running over the same 16th-note clock:

| Lane | Holds |
| --- | --- |
| Notes | The row: up to 12 cells, each with a pitch |
| Gate | Which of 16 steps play |
| Mask | Which of those are skipped |
| Accent | Which steps are loud |
| Slide and octave | Which steps slide into the next, and which jump up an octave |

With all lanes at simple lengths, the line repeats every bar. Give them different lengths and the same few notes keep meeting different accents, slides and rests. **Polymeter** steps through these sets of lengths, and the page shows how long the whole pattern takes to repeat:

| Polymeter | Notes | Mask | Accent | Slide and octave | Repeats after |
| --- | --- | --- | --- | --- | --- |
| 0 | 8 | 16 | 16 | 8 | 1 bar |
| 17 | 12 | 16 | 16 | 8 | 3 bars |
| 33 | 10 | 16 | 16 | 8 | 5 bars |
| 50 | 5 | 12 | 16 | 8 | 15 bars |
| 67 | 7 | 12 | 16 | 8 | 21 bars |
| 83 | 7 | 12 | 10 | 8 | 105 bars |
| 100 | 7 | 11 | 9 | 5 | 3,465 bars |

The gate lane always stays at 16, so the line keeps its place against the drums.

### The row

Each cell stores a random number from 0 to 1, not a note. **Notes** sets how many different pitches there are, and the numbers choose among them with falling odds: the first pitch is the most common, the second half as common, the third a third as common. The first pitch is always the current chord's root, so the line has a home note without anyone writing a melody. **Range** and **Register** place those pitches, and the chord's scale tunes them.

Because the cells never change on their own, every knob can be turned away and back without losing the row.

### Gates: letting notes through

Density starts from a Euclidean rhythm and adds steps in a fixed order, so a busier setting always contains the sparser one. The mask lane is a second even spread that cancels some of those steps. As its length differs from 16, the gaps move from bar to bar.

**Notes move: every step or every hit** is a switch.

- **Every step:** the row runs underneath all the time and the gates reveal parts of it. Adding hits uncovers notes and never moves the ones already playing.
- **Every hit:** the row waits during rests. The order of pitches is kept, and changing the rhythm moves them to new places.

### Written lines

A link can bring a melody with every note written out. It plays instead of the row and
follows neither the chords nor the lanes. Only Drop, Swing and Accent work on it. New row
returns the line to a row.

### Your own notes

Up to 16 notes you write play instead of the row. The rules are in
[`phrase.ts`](../packages/midi/src/engine/phrase.ts).

- **A note is a scale step from home,** the key's root nearest to Register, so it stays at its pitch
  while the chords change. With **Chords move them** on, home and the scale are the chord's, so the
  line keeps its shape and moves with each chord. A note outside the scale keeps its distance in semitones from the
  scale step below it.
- **Notes follow one another,** each with its own length from 1 to 16 steps. A length of 0 is an
  empty place. There is no grid to place them on, so one knob is one note, and any loop length is
  possible.
- **Notes stay on 25 keys,** from C to C around Register. One past the edge moves by octaves.
- **Loops** plays only the first of them. It has Polymeter's place on a controller screen, because
  it does for your notes what Polymeter does for a row's.
- **They start as a copy** of what the line plays: two bars when their notes fit in 16, or one. The
  copy leaves out Shift, Drop and Transpose, which then work on it as they did on the row.
- **Shift, Drop, Swing, Accent, Slide, Register, Transpose and Pace** work as on a row. Polymeter
  sets only the lengths of the accent and mask lanes. Gate is a share of each note's own length.
  Mutate moves one unpinned note by a step or two.
- **Link** makes B play A's notes, with its own Shift and Register.

### Slow change

**Transpose** adds a four-step row that moves the whole line by scale steps. **Pace** sets how long each of its steps lasts, from 16 bars to half a bar. **Mutate** uses the same slow clock: at each tick it may write a new number into one cell. At 0 nothing is written and the row is locked.

### Chords

**Chords** removes notes from what the line may use. At 0 it can use the chord's whole scale. Turning up removes the notes that clash most, then the other non-chord notes, then all but the root and fifth, and at 100 only the root is left. The removed notes move to the nearest one that remains, so the pattern keeps its rhythm and shape while its harmony narrows.

### Two lines

**A** and **B** each have their own row, knobs, channel and mute. **Link** makes B read A's row through its own gates, order, register and lane lengths. Shift then offsets B against A, and one row becomes two interlocking parts.

### Recording a loop

Long patterns run freely by default. **Restart every 8 bars** makes the lanes start again together, so with Mutate at 0 the result fits a 128-step pattern on the box.

## The 16 knobs

Every knob runs from 0 to 100. Knobs 1 to 6 are the drum tab's knobs, in the same order, so a hand that knows one tab knows the others. The chords tab uses the same positions for the controls it shares.

|  | 1 | 2 | 3 | 4 |
| --- | --- | --- | --- | --- |
| **Rhythm** | 1 Density | 2 Shift | 3 Polymeter | 4 Drop |
| **Touch** | 5 Swing | 6 Accent | 7 Gate | 8 Slide |
| **Notes** | 9 Notes | 10 Range | 11 Order | 12 Register |
| **Movement** | 13 Mutate | 14 Transpose | 15 Pace | 16 Chords |

| Knob | From 0 to 100 | Start |
| --- | --- | --- |
| Density | One hit a bar, through the row's own count (5 to 10) at 50, to every step | 50 |
| Shift | Moves the gates 0 to 15 steps later over the row | 0 |
| Polymeter | All lanes together, to every lane at its own length | 35 |
| Drop | The mask cancels nothing, to about three steps in four | 0 |
| Swing | Straight to triplet; one value for the whole app | 0 |
| Accent | Every hit equal, to a strong difference on the accent lane | 50 |
| Gate | Very short, to held until the next note | 30 |
| Slide | No slides, to every step sliding | 15 |
| Notes | One pitch, to eight | 45 |
| Range | All pitches together, through an octave at 50, then octave jumps on more and more steps | 50 |
| Order | Reads the row forward, then in jumps of growing size, up to backward. Only orders that play every cell are offered | 0 |
| Register | Where the home pitch sits, around MIDI note 28 to 72 | 30 |
| Mutate | **0 is locked.** Then the chance that one cell is rewritten at each slow tick, up to always | 0 |
| Transpose | No movement, to moves of up to five scale steps | 0 |
| Pace | A slow tick every 16, 8, 4, 2, 1 or half a bar | 40 |
| Chords | The chord's whole scale, down to its root | 40 |

Knobs that move in steps show the result in words: "repeats after 15 bars", "every 3rd note", "every 4 bars", "A C E".

## Playing it

- **New row** fills the row with new numbers and leaves the knobs alone.
- **Back** steps through the last 16 rows, including each version Mutate made.
- **Mutate locks what you hear.** Turn it up until something good comes round, then turn it to 0. The row keeps its current version and does not return to the original.
- **Drag a cell** to set its pitch by hand. **Tap a cell** to pin it, so Mutate leaves it alone.
- **Double-tap a knob** to reset it, as today.
- **Move slowly.** Most of the change comes from one knob at a time over many bars.

### On screen

From top to bottom: the A and B switch with mute and Link; the lanes as rows of cells, each at its own length with its own playhead, so you can see them drift apart and line up; the note playing now and the current chord; New row, Back and the "Notes move" switch; then the knobs in their four rows. At phone width the four columns must still fit with touch targets of at least 44 px.

### With a 16-knob controller (optional, shared by all tabs)

Any controller that sends CC works, such as the OXI E16. The page never needs one.

- **One controller page per instrument.** The CC number picks the knob and the channel picks the instrument: channel 1 drums, 2 line A, 3 line B, 4 chords. Channel 5 is the chords tab's second page, channels 7 and 8 are the notes you write on lines A and B, and 9 and 10 their lengths. Switching pages on the controller switches what you play, whatever the phone shows. CC 102 to 117 are the defaults, and "learn" maps any others.
- **No jumps.** Relative CC (1 and 127, or 63 and 65) moves the knob from where it is. With absolute CC, the page sends changed values back so the controller's knobs follow. If a controller can't receive them, a knob takes over only once it passes the current value.
- **Presses** arrive as a CC or a note. Pressing 13 freezes Mutate at 0, and pressing it again lets it move. Pressing any other knob resets it.
- **The controller's clock is ignored,** so the page keeps following the box.

## What it needs from the chords tab

Melodics reads one function and nothing else. How chords are chosen, voiced and played belongs to the [chords tab](chords.md).

```js
/** The chord at a step, counted in 16ths from the song start. Works for future steps. */
chordAt(step) => {
  root: 0,             // pitch class, 0 to 11
  tones: [0, 4, 7],    // pitch classes, from the root
  bass: 0,             // pitch class
  scale: [0, 2, 4, 5, 7, 9, 11], // pitch classes that fit this chord, from the key's root
  changesAt: 16,       // step of the next change, or null if it never changes
}
```

- `scale` belongs to the chord, so a borrowed chord brings its own notes and melodics needs no special case. It is always seven notes that include the whole chord.
- Chords often change off the barline, so `changesAt` can be any step.
- A future chord can still change while you play. Ask again each time notes are scheduled, and never store the answer. Notes already sent stay as they are.
- With no chords set, it returns the key's home chord, so this tab can be built and used first.
- A loop may have no clear home chord, so melodics uses the current chord's root and never the key's.
- The chords tab can play its own bass. Use that or a low melodics line, not both.

## How it is built

- **Every lane is read from the step count,** so the line is right after a jump in song position. In "every hit" mode the position is the number of hits so far.
- **The row is saved state.** The drum pattern is rebuilt from a seed and the knobs. A mutated row can't be, because locking has to keep the version that is playing.
- **One transport plays every tab.** It follows the box, or its own tempo when no box sends a clock.
- **Note ends are sent when they are due,** because the tempo or the next hit can change first. A slide ends just after the next note starts. Two notes of the same pitch never overlap, or the first note's end would cut off the second.
- **Slides depend on the sound.** The page only overlaps the notes. On the Digitone II, set the track's play mode to MONO or MONO LEG. and portamento to LEGATO ONLY.
- **The app makes no sound.** It sends MIDI, and the box plays it.

## Checked so far

The tests in `packages/midi/test/` cover the behavior above: how long each pattern takes to repeat, that a denser setting keeps every note of the sparser one, that every order plays every cell, that no note leaves the chord's scale, and that Mutate changes one cell at a time. The last two Polymeter lengths are calculated, not run.

The clips let you hear Polymeter, Density, Transpose, Mutate, Link and Shift. Swing, pins, "every hit" and "Restart every 8 bars" have not been heard.

## Still to build

- Tuning the starting values and curves on the Digitakt II and Digitone II
- Controller pages for Chords, and spare buttons for New row, Back, mute and the two switches

## Still to settle

- **Phone, box and controller together.** Not tested. It needs a USB hub, or one of them on Bluetooth.
- **Slides received from the page.** Confirm on the Digitone II that overlapping notes glide as expected.

## Left out of the first version

Ratchets, setting each lane's length by hand, chance per step, and saving rows by name.

## Sources

- [Kria: a loop length and clock for every parameter](https://monome.org/docs/ansible/kria/)
- [Caterina Barbieri on permutation, and on gate subtraction as the compositional engine](https://caterinabarbieri.com/Patterns-of-Consciousness-Liner-Notes)
- [Autechre on rules, gradual change and steering by ear, Sound on Sound](https://www.soundonsound.com/people/autechre)
- [Marbles manual: locking loops and removing notes from a scale](https://pichenette.readthedocs.io/en/latest/modules/marbles/manual/)
- [Turing Machine review, Sound on Sound](https://www.soundonsound.com/reviews/music-thing-modular-turing-machine-mkii)
- [Metropolix manual: play orders](https://www.analoguehaven.com/intellijel-designs/metropolix-solo/manual.pdf)
- [Berlin-school sequencing: transpose, mute, change one layer at a time](https://0zkmusic.com/articles/berlin-electronic-school/)
- [TB-303: pitch and timing entered separately, MusicRadar](https://www.musicradar.com/news/producers-guide-roland-tb-303)
- [Loops of different lengths, Ableton](https://makingmusic.ableton.com/asynchronous-or-polyrhythmic-loops)
- [Phase shifting](https://musictheory.pugetsound.edu/mt21c/PhaseShifting.html)
- [Digitone II manual, portamento and play modes](https://elektron.se/wp-content/uploads/2024/10/Digitone-2-User-Manual_ENG_OS1.00A_241024.pdf)
- [OXI E16 manual](https://manuals.takazudomodular.com/oxi-e16-manual/original.pdf) and [release notes on MIDI feedback](https://github.com/OXI-Instruments/OXI-E16-Releases/releases)
