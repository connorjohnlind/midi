# Melody tab

The **Melody** tab finds melodies and lets them change. It plays up to four lines, which hear each other, the drums and the chords. The other tabs are Drums, [Bass](bass.md) and [Chords](chords.md).

The rules are in [`packages/midi/src/engine/`](../packages/midi/src/engine/): `melody.ts` plays one line, `melodySource.ts` generates one, `melodyIdeas.ts` changes one, `melodyTogether.ts` changes several, and `melodics.ts` holds the four.

## Goal

A box lets you write one step at a time on one track at a time, and does it well. This tab is for what comes before: finding a tune, making several lines fit, and letting them move. You explore, find something, record it and leave.

- **Many tunes, few kept.** Another one costs one tap, and so does keeping it.
- **Rules, not inference.** Every idea is a fixed rule with a name and a reason. The same seed always gives the same tune, and nothing is learned from anyone's songs.
- **Your hand wins.** A note you place never moves, whatever changes around it.
- **Guardrails.** Notes stay on 25 keys, and by default one that would rub against the chord steps aside.

## Three ways to work

They share the same lines. Opening another page changes nothing you hear, and Undo works across all of them.

| Page | What it is for |
| --- | --- |
| **Shape** | Generate a line and turn it into another while it plays |
| **Keys** | Give a line your own notes |
| **Ideas** | Take the line you have somewhere new |

### Shape

A line is a few pitches that turn over a rhythm of another length, as on a modular sequencer. One seed draws both, so a turn of Dice gives another line with the same settings, and turning back finds the one before. No tune is stored. The rules are in `melodySource.ts`.

| Knob | At its start | Turned |
| --- | --- | --- |
| Notes | Drawn | How many pitches there are before they come again, up to 16 |
| Spread | Drawn | From one pitch to all 25 keys |
| Path | Drawn | Up, down, both, jumps, step by step, or anywhere. Then in pairs, mostly low, mostly high, wider and wider, by the golden number, by the bits of a count, nested, in long waves (pink), or all over the keys |
| Each | 1 | How many hits stay on a pitch |
| Octave | | Moves the 25 keys and the line |
| Color | The scale | Into the chord, or to the open notes around it |
| Chords | Soften clashes | Never move, only chord notes, go with the chords, only colors, a third over them, against them, ahead of them, behind them, or a half step outside |
| Dice | | Another draw |
| Hits | Drawn | Adds hits, or takes them from the weakest places first |
| Even | As drawn | Spreads the hits out |
| Length | | How long the line is before it starts over |
| Later | On time | Starts it some steps later |
| Hold | As written | Shorter, or held up to the next note |
| Accents | | How many loud hits, spread over their own loop |
| Change | Half | How much is new each round. At 0 it repeats |
| Listens | Its own rhythm | Between the hits of the other lines, with them, or right after them |

### Ideas

[Ideas](ideas.md#melody-this-line) says how its lists work and has every rule, for one line and for several together.

### Keys

The generator of Shape, with the notes it may use chosen by ear. Every chord of the loop has its own keyboard, and the keys lit there are all the line may play while that chord is there. They have no order: Path, Notes, Each and Dice still make the pattern, and Hits and Even the rhythm, so the line stays generated and you decide its color chord by chord. A chord with none lit plays as on Shape, so you can take over one chord at a time.

A button fills a chord, and every tap of the same one goes on to another way, from near to far outside: the **Chord** and its parts, its **Scale** and the others that hold it, **Colors** it doesn't have, **Five** notes, the triad **Above** it, **Out** of the key, or **All** 25 keys.

## How a line changes

The first round is always the tune. Each later round changes some of its notes, up to half with Change at 100.

The rules follow what was counted in 139 sections of 100 songs by Boards of Canada, Aphex Twin, Autechre, Thom Yorke and Radiohead from Kid A on, as others transcribed them:

| Counted | Share | Rule |
| --- | --- | --- |
| Repeated phrases that change something | 71% of 221 | Change starts at half, not at 0 |
| The change is another pitch | 36% | The same share |
| A note is left out | 26% | The same share |
| A note is added | 25% | The same share |
| A note moves | 13% | The same share |
| Changes in each quarter of the phrase | 17, 24, 26 and 33% | The end changes first |
| New pitches that the phrase already had | 49% | Half come from the phrase |
| New pitches within 4 half steps | 66% | Others are one or two scale steps away |
| The melody keeps its pitch over a chord change | 42% of 1,089 | Only a note that rubs moves |

**Keep** makes the round that plays the tune the next ones start from.

## What a line hears

- **Everyone listens to what was written,** from before anyone listened, so two lines that listen to each other never chase each other.
- **A line listens only to lines that play.**
- **A bar with notes never falls silent,** except when it listens and finds no room.

## How it is built

- **A bar is worked out from its place in the song,** the melody and what is around it. Nothing is remembered between bars, so a jump, a held bar and a take all play the same.
- **A melody is notes with a place, a length and a pitch,** up to 8 bars long. Its knobs are numbers beside them, and changes are never written into it until Keep.
- **Notes outside the scale stay** as they were placed until something changes them.
- **Notes past the end wait.** A shorter length hides them, and a longer one brings them back.
- **The box makes the sound.** The app sends it MIDI, and plays its own Rhodes only when no box is chosen.

## With 16 knobs

An OXI E16 has the knobs of Shape, in the same places. [The app's README](../apps/drum-pad/README.md#play-it-from-a-knob-controller) says what else it does.

## Still to find out

- How it plays from the phone into the Digitakt II and Digitone II over some weeks
- Whether the starting value of Change is right by ear

## Sources

- [Autechre on rules, gradual change and steering by ear, Sound on Sound](https://www.soundonsound.com/people/autechre)
- [Marbles manual: locking loops and removing notes from a scale](https://pichenette.readthedocs.io/en/latest/modules/marbles/manual/)
- [Turing Machine: a loop that locks or drifts, Sound on Sound](https://www.soundonsound.com/reviews/music-thing-modular-turing-machine-mkii)
- [Loops of different lengths, Ableton](https://makingmusic.ableton.com/asynchronous-or-polyrhythmic-loops)
- [Phase shifting](https://musictheory.pugetsound.edu/mt21c/PhaseShifting.html)
