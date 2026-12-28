# Chords tab

The **Chords** tab is a place to **write** chord loops that are complex, beautiful or haunting, one move at a time. The app has three tabs: Drums, [Melodics](melodics.md) and Chords. [Four clips](README.md) demonstrate its tools. The tab itself isn't built yet.

This is a set of writing tools, not a generator. You make every choice. The tab's job is to put unusual moves within reach, let you hear each one in place, and handle the voicing.

- **Notes come first, names second.** A chord here is four voices and a bass note. Every tool moves voices. The app works out the chord's name afterwards.
- **No key required.** The most striking loops often have no clear home. The key menu is there if you want it, and nothing is forced into it.
- **No genres, presets or ready-made progressions.**

## What gives this harmony its sound

| Device | What it does | Tool |
| --- | --- | --- |
| **Held note** | One note stays while every chord around it changes, often on top. It ties unrelated chords together and changes meaning under each one. | Pin |
| **Creeping line** | One voice moves by semitones under or inside chords that barely change. The small step carries the weight, and it can [link chords from different keys](https://music.arts.uci.edu/abauer/6.2/readings/Capuzzo_NRT_and_pop.pdf). | Line |
| **Chromatic mediant** | Same kind of chord, a third away, [one note shared](https://viva.pressbooks.pub/openmusictheory/chapter/mediants/). C minor to E♭ minor. | Doors |
| **Far mediant** | A third away, major to minor or back, [no notes shared](https://viva.pressbooks.pub/openmusictheory/chapter/mediants/). C minor to E major is the eeriest: [every voice moves one semitone](https://music.arts.uci.edu/abauer/3.1/notes/Audacious_Euphony_2_Hexatonic_Cycles.pdf), so the ear can't settle which chord is stable. | Doors |
| **Slide** | The third holds while the root and fifth shift a semitone. C minor to B major. A favorite of film composers. | Doors |
| **Borrowed chord** | One chord takes its notes from a darker or brighter scale on the same root, such as F minor in C major. | Shade |
| **Lowered second** | A chord a semitone above home gives a [dark, not-quite-minor](https://flypaper.soundfly.com/?p=22134) color, more so over a bass that doesn't move. | Shade, Bass |
| **Foreign bass** | The bass is [not the chord's root, or not in the chord](https://chordprogressions.org/theory/slash-chords/). A held bass keeps tension under moving chords. | Bass |
| **Sliding shape** | One chord shape [moves whole](https://www.d.umn.edu/~jrubin1/JHR%20Nonfunc1.htm), ignoring the key. | Shift |
| **Bare and clouded chords** | Fifths, stacked fifths, sus2 and add9 don't say major or minor. | Color |
| **Bittersweet chords** | In listening tests, [major sevenths scored highest for nostalgia](https://jyx.jyu.fi/bitstream/handle/123456789/54342/978-951-39-7067-3_vaitos22062017.pdf), above all with the seventh in the bass. | Color, Bass |
| **Semitone rubs** | [Minor ninths and major sevenths against a held note](https://mtosmt.org/issues/mto.15.21.2/mto.15.21.2.heetderks.html) deepen the melancholy. | Pin, voices |
| **Late voices** | One voice stays on the old chord a little longer, then falls into place. | Linger |
| **Weak or missing home** | The home chord is [inverted, buried mid-phrase or never played](https://mtosmt.org/issues/mto.17.23.2/mto.17.23.2.spicer.html). | Order, Bass |
| **Odd lengths** | Three or five chords, or phrases of uneven length. | Length |
| **Worn tuning** | Slow pitch drift between voices, like old tape. | Drift |

Two findings shape how the tools behave:

- **Contrast matters more than the amount of strangeness.** The uncanny moves work best when [plain harmony surrounds them](https://mtosmt.org/issues/mto.17.23.4/mto.17.23.4.forrest.html), and listeners most enjoy a [surprising chord after a predictable stretch](https://www.marcus-pearce.com/assets/papers/CheungEtAl2019.pdf). So the tools change one chord at a time, and Doors play the chord before, then the new one.
- **Suggestions make people bolder, if they fit.** In a study of [a tool that suggested chords in context](https://www.eecs.harvard.edu/~kgajos/papers/2016/huang16chordripple.shtml), music students adopted more adventurous chords.

## The screen

### The strands

The loop is a small score. Time runs left to right, pitch runs upward, and each voice is a colored strand joining its notes from chord to chord. The bass is a separate strand below. You see at a glance which notes hold, which creep and which leap.

- **Tap a chord** to select it and hear it.
- **Drag a note up or down** to move that voice by semitones, or tap it and use the buttons below. A voice stops before it meets its neighbors, so voices never cross. The chord's name changes as you go.
- **Press and hold a note** to pin it. Pinned notes stay through every other tool. Drag the pin sideways to hold the note through more chords.
- **Record** plays one clean cycle for the box to record, from the top of the loop, then stops.
- **Drag a chord's right edge** to change its length, in 8ths. Add, copy, delete and reorder chords. A loop has one to eight.
- Notes a semitone apart are marked, so a rub is always a choice.

### The tools

A bar under the strands shows one tool at a time for the selected chord.

- **Doors:** the moves out of the previous chord, grouped by device and ordered from most shared notes to none. Each card has a plain name, the chord, and what moves: "Far mediant. E. All three notes move a semitone." Tap a card to hear the previous chord, then the new one, and to see it in the strands. Tap Keep to use it, or tap the card again to go back. Color carries over, so the move from Cm9 to its chromatic mediant gives E♭m9.
- **Shade:** seven steps from dark to bright around the current root or the key. Only this chord changes.
- **Color:** the chord types on the current root, from bare fifth to clouded.
- **Bass:** follow the root, hold through the loop, step by semitones, or any note you pick. Each choice shows the resulting name, such as A♭maj7/G.
- **Line:** pick a voice and a direction. The app walks it by semitones or scale steps across the chords you select and offers chords that fit each note.
- **Bridge:** pick two chords. The app fills the slots between them with the smoothest path.
- **Shift:** moves the whole shape by semitones, bass included or not.

**Undo** goes back through every change. **A and B** hold two versions of the loop to compare while it plays.

You can start from a chord played on a MIDI keyboard, from four notes tapped on the strands, or from the chord menu.

## On 16 knobs

Everything works on the screen alone. With a controller (input as on the Melodics tab), chords has two pages. The Play page is on channel 4 with the other instruments. The Write page is on channel 5.

**Write:** changes the selected chord. These knobs need relative messages, because a voice has no fixed range.

| | | | |
| --- | --- | --- | --- |
| **1 Voice 1** (lowest) | **2 Voice 2** | **3 Voice 3** | **4 Voice 4** (top) |
| **5 Bass** | **6 Shade** | **7 Color** | **8 Shift** |
| **9 Chord** | **10 Door** | **11 Reach** | **12 Register** |
| **13 Line** | **14 Spread** | **15 Linger** | **16 Length** |

- **1 to 5:** turn to move the voice a semitone, press to pin it.
- **9:** turn to choose the chord, press to hear it in place.
- **10:** turn through the doors and hear each one, press to keep it. **11** sets how far they reach, from two shared notes to none.
- **13:** turn to set the walk of the last voice you touched, press to apply it.
- Pressing any other knob undoes its last change.

**Play:** changes the whole loop while it runs. The shared knobs keep the same positions as on the other tabs.

| | | | |
| --- | --- | --- | --- |
| **1 Density** | **2 Shift** | **3 Pace** | **4 Drop** |
| **5 Swing** | **6 Accent** | **7 Gate** | **8 Strum** |
| **9 Color** | **10 Spread** | **11 Linger** | **12 Register** |
| **13 Mutate** | **14 Shade** | **15 Drift** | **16 Voices** |

- **Density, Shift and Drop** follow the Melodics tab's rhythm rules. With Density at 0, each chord is struck once.
- **Voices** thins the chords from four notes to two.
- **Mutate** is off at 0. Turned up, it now and then swaps one chord for one of its doors and never touches a pinned note.
- Play knobs lie on top of the written loop. At their starting positions you hear exactly what you wrote.

## The engine

### Data

```js
{
  length: 16,                 // 16ths
  notes: [36, 55, 60, 63, 67], // MIDI notes, low to high: the bass, then voices 1 to 4
  pins: [false, false, false, false, true],
  linger: [0, 0, 0, 0],       // 16ths each voice arrives late
}
```

The loop also stores its length: a number of bars, "auto" (whole bars that hold every
chord, the default) or "exact" (the chords' own total). The last chord holds to the end
of the loop, and chords past it aren't played. The box's play, stop and tempo drive it,
and bar 1 of the loop is the start of the song.

Names, scales, start times and strand colors are worked out from this and never stored.

### Parts

1. **Chord names.** 24 chord types on 12 roots: fifth, triads, sus, 6ths, 7ths, 9ths, 11ths, ♯11, ♯5, minor-major 7th. Anything else shows its notes. The bass goes after a slash.
2. **Voicing search.** Lists every way to place a chord in four voices and picks the one with the least movement from the chord before and to the chord after, keeping pins fixed. It adds a cost for close notes low down and for [wide gaps at the top with tight ones below](https://arxiv.org/abs/2603.29710). A rub you made by hand is never tidied away.
3. **Doors.** Names the relation between two chords: shared notes, distance between roots, same or changed quality. Doors act on the triad inside the chord, then Color is put back.
4. **Path solver.** Finds the smoothest route through all the slots at once, given any fixed notes. Pin, Line and Bridge are the same solver with different notes fixed. This is the main piece to build well.
5. **Player.** Sends chords with strum, late voices and drift.

### Tried in a throwaway script

- From C minor, 287 other chords are in reach. Sorted by movement and simplicity, the first eight are mostly everyday choices, and the striking ones sit lower: slide 9th, far mediants 18th and 51st, chromatic mediants down to 32nd. **That is why doors are grouped by device and not ranked in one list.**
- Pinning one note leaves about 88 chords. Pinning two leaves 18, which is a good number to browse.
- A bridge from C minor to E major in five slots came out as Cm, A♭maj7, A♭, A♭m, E. Each step moves one voice by one semitone.
- A top line falling C, B, B♭, A came out as Cm, G, Gm, Dsus4, with the lowest and third voices not moving at all.
- Bridges of four slots from C minor to every other major and minor triad never needed a step of more than 5 semitones in total.
- Solving eight slots took under 0.1 s on a server. Phone speed is untested.

This shows the tools reach the devices. It says nothing about whether a loop is good. That is the player's call.

## Judging the results

Only an ear can say whether a loop is good. Tests cover notes, names, movement
and pins. Clips and mocks come before a build when the way something sounds or
looks is still open, chords are heard alone, and a loop is written by hand with
the tools, never generated.

## What the other tabs read

One pure function, `chordAt(step)`, with `step` in 16ths from the song start. It answers for future steps too.

```js
{
  name: "Cm7",          // spelled for the chord, or its notes when no type fits
  root: 0,              // pitch class, 0-11
  tones: [0, 3, 7, 10], // pitch classes, from the root up
  bass: 0,              // pitch class
  scale: [0, 2, 3, 5, 7, 8, 10], // seven pitch classes that hold the whole chord
  changesAt: 16         // step of the next chord change, or null if there is none
}
```

- **`scale` changes with the chord.** It is the major, melodic minor or harmonic minor scale that holds the chord and shares the most notes with the scale before it. Every chord type above fits at least one. Notes run upward from the key's root.
- **Don't assume a home chord.** Use `root` and `scale`, not the key.
- While the loop isn't playing, it returns the key's home chord.
- Late voices don't delay `changesAt`.
- Answers for steps not yet sent can change while you write, so ask again at every scheduling pass.

## Sending to the hardware

- **Chords and bass each have a channel setting,** separate from the drum pads' channel. They start on the same one.
- **Digitone II is the natural target.** Its [16 voices are shared by all tracks](https://perfectcircuit.com/signal/elektron-digitone-ii-review), so long releases can take voices from other tracks.
- **One note per channel** puts each voice on its own channel. Digitakt II audio tracks are [monophonic](https://www.soundonsound.com/reviews/elektron-digitakt-ii?amp), so they need it to play a chord. Drift needs it too, because pitch bend moves a whole channel.
- **Long notes need a new way to end.** `Sequencer` sends each note's end together with its start. A held chord can't work like that, because the tempo or the chord may change first and [Chrome can't cancel a message already sent](https://caniuse.com/mdn-api_midioutput_clear). Keep a list of sounding notes, send each end when it is due, and end them all on stop, page hide or a device change.
- **A held note stays held.** If a voice doesn't move between chords, don't strike it again unless Density asks for a new hit, or the "Notes that stay" setting does, for sounds that fade while a key is held.
- **The page makes no sound.** Everything is heard on the connected synth, a chord tried in Doors included, and the tab says so when none is connected.
- **The Digitone II comes first.** By default all five notes go to one of its tracks, on channel 4, and the bass can move to its own channel.

## Steps

Drums, Melodics and Chords live in one app, built from one shared set of
components. Melodics and Chords are built side by side. Build the writing tools
first: the Play page only matters once there is a loop worth playing.

**First version,** enough to write a loop:

- Chord data, names and `chordAt`, as pure functions with tests
- Voicing search, with tests for pins
- Strands: select, drag, pin, bass and length. Add, copy and delete chords. Undo
- A chord menu, to pick any root and type
- Doors, with hearing in place and Keep
- Output over MIDI, with note ends sent when due
- Melodics reads `chordAt`

**Then stop and write a few loops with it,** and change the design before going on:

- Color, Shade, Shift, A and B
- The path solver, then Line and Bridge
- One note per channel
- Play page, then Linger and Drift
- Controller pages

## To find out

- Whether strands work with a thumb on a phone, or need landscape
- Whether the solver is fast enough on a phone while a finger drags
- Whether both boxes follow pitch bend on each track's channel
- How many notes one step of a Digitone II synth track records from live MIDI

## Sources on tools

- [Navichord](https://apps.apple.com/us/app/navichord-chord-sequencer/id916452748): a grid where neighboring chords share notes. Reviewers like one-finger chords and find switching editors confusing.
- [Scaler 3](https://www.andrulian.com/review-of-scaler-3-music-theory-and-compostion-tool/): safe chords in an inner ring, adventurous ones outside, plus mediants and borrowed chords.
- [Cthulhu](https://www.soundonsound.com/techniques/ableton-live-chord-machines): locks one voice while the rest change.
- [Orchid](https://futuremusic.com/2026/08/telepathic-instruments-orchid-orc-1-review/): one dial moves a chord through its voicings. It can't store your own voicing or widen the spread.
- [HiChord](https://updater.hichord.shop/manual/): borrowed chords on a joystick, hidden behind modes.
- [Oedipa](https://im9-site.pages.dev/products/oedipa/): walks chords one changed note at a time, chosen by pattern or chance.

None of these shows the voices as lines you can hold and bend, which is what this tab is built around.

## Boundaries

Build from public documentation, with original names and interface. Copy no firmware, presets, graphics or songs.
