# Melodics tab

The **Melodics** tab finds melodies and lets them change. It plays up to four lines, which hear each other, the drums and the chords. The app has three tabs: Drums, Melodics and [Chords](chords.md).

The rules are in [`packages/midi/src/engine/`](../packages/midi/src/engine/): `melody.ts` plays one line, `melodyMoves.ts` changes one, `melodyTogether.ts` changes several, and `melodics.ts` holds the four.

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
| **Ideas** | Find a tune, or take the one you have somewhere new |
| **Knobs** | Turn a tune into another while it plays |
| **Keys** | Give a line your own notes |

### Ideas

A tap plays an idea, and another keeps it. The next one starts from the tune you had, not from the one you just heard. An idea that would change nothing is left out.

| Notes | What it does |
| --- | --- |
| Same habits | From each note it goes only where the tune has already gone (a Markov chain of the tune itself) |
| One note | One pitch while the chords move |
| Hold a color | Long notes just outside the chord |
| Keep coming back | Every second note is the same low one |
| Same start, new end | The second half starts the same and walks home |
| Move the phrase | The second half is the first, two steps lower |
| Only three notes | Every pitch goes to the nearest of three |
| Walk down home | It ends in steps down to the home note |
| Roll the chord | The chord's notes in order |
| Never move, Go with the chords, Outline the chords, Soften the clashes | What happens when the chord changes |

| Rhythm | What it does |
| --- | --- |
| Around the drums, With the drums | Hits keep off kick and snare, or land on them |
| Three notes turning | Three pitches over a rhythm they never line up with |
| Every three steps | Rolls across the beat |
| Lean over the bar | Notes hold into the next chord |
| Long, long, short | 3, 3 and 2 steps |
| Breathe | Silence at the end |
| Give way, Play on | Thins out in bars where the drums are full, or doesn't |
| Rarely repeats | Pitches and accents loop at their own lengths |
| Twice as slow, Twice as fast | The same tune at another speed |
| Moving hits, Steady hits | Only the rhythm changes, or only the notes |

| Lines | What it writes on the others that play |
| --- | --- |
| Fill the gaps | Every line plays where the others rest |
| One after another | The same tune, later (a canon) |
| Two speeds | The same tune, twice as slow |
| Slide apart | The same tune, each line a little shorter |
| Sing along | The same rhythm on other notes |
| Step aside | Every line keeps its tune and starts where it meets the fewest hits of the others |
| 3 on 4, Drift, Odd | Every line keeps its tune and loops at its own length |

**New** offers a tune of each of nine kinds, because tunes of one kind soon sound alike: a walk by step, long notes, a cell that turns out of step with its rhythm, falling lines, question and answer, two heights, a pulse, bursts and wide leaps.

**Others** makes every idea again in another way: another anchor, another distance, another odd step. The first version of each is the plainest. Ideas add up, since each one you keep is where the next starts.

### Keys

A piano roll places a note and its rhythm at once. Here the two are apart: you choose up to eight pitches in order, and they turn over the rhythm the line has. They stay yours, so from then on only the rhythm changes by itself.

### Knobs

| Knob | At its start | Turned |
| --- | --- | --- |
| New tune | | Another tune. Turning back finds the one before |
| Leaps | As written | Pitches closer together, or further apart |
| Color | As written | Into the chord, or to the notes around it that don't rub |
| Octave | | Moves the 25 keys and the tune |
| Density | As written | Takes notes from the weakest places first, or adds them on the strongest |
| Note loop | All notes | Only the first few pitches, over the same rhythm |
| Order | As written | From last to first, there and back, every third one, or drawn anew |
| Hold | As written | Shorter, or held up to the next note |
| Chords | Soften clashes | Never move, only chord notes, or go with the chords |
| Even | As written | Spreads the hits out |
| Length | | How long the line is before it starts over |
| Later | On time | Starts it some steps later |
| Accents | | How many loud hits, spread over their own loop |
| Listens | Its own rhythm | Between the hits of the other lines |
| What changes | Both | Only the notes, or only the rhythm |
| Change | Half | How much is new each round. At 0 it repeats |

Every knob but New tune and Octave lies on top of the tune: back at its start, the tune is as it was.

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
- **The app makes no sound.** It sends MIDI, and the box plays it.

## With 16 knobs

An OXI E16 has the eight knobs above, plus trying ideas, the line's length, start, evenness and accents. [The app's README](../apps/drum-pad/README.md#play-it-from-a-knob-controller) lists them.

## Still to find out

- How it plays from the phone into the Digitakt II and Digitone II over some weeks
- Whether the starting value of Change is right by ear

## Sources

- [Autechre on rules, gradual change and steering by ear, Sound on Sound](https://www.soundonsound.com/people/autechre)
- [Marbles manual: locking loops and removing notes from a scale](https://pichenette.readthedocs.io/en/latest/modules/marbles/manual/)
- [Loops of different lengths, Ableton](https://makingmusic.ableton.com/asynchronous-or-polyrhythmic-loops)
- [Phase shifting](https://musictheory.pugetsound.edu/mt21c/PhaseShifting.html)
