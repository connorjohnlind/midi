# Bass tab

The **Bass** tab writes the lowest line of a track, and [chords](chords.md) can come from it. It is a tab of its own because a bass has two jobs that no melody has: it decides what the harmony rests on, and it shares the low end with the kick.

The rules are in [`packages/midi/src/engine/`](../packages/midi/src/engine/): `bass.ts` writes the bass, `bassIdeas.ts` has ideas for it, and `bassChords.ts` finds chords over it.

## Two layers

| Layer | What it is | Speed |
| --- | --- | --- |
| **Ground** | The notes the bass rests on, up to 8, each with a length | Slow |
| **Figure** | The rhythm, and the notes played around the ground | Fast |

- **The figure moves with the ground.** A note placed by hand is kept as a distance from the ground, so it goes along to the next one. A melody keeps its pitch instead.
- **Each note of the ground is heard as it arrives,** whatever the knobs do. Only with Kick at 0 it can wait until just after a kick. That is how the ear knows where the harmony is. Taking that hit out by hand is the one way to silence it.
- **It starts empty.** A first note put in by hand is the only one. Any other first change writes a plain bass with that change in it.
- **One note at a time.** A slide holds a note until just after the next one starts, which is what makes a synth in mono or legato glide.

## Who leads

Neither tab. Each owns its notes, and only you change them.

| | Own notes | Follow chords |
| --- | --- | --- |
| **The ground** | Written here | The lowest notes of the Chords tab, read as they play |
| **When a chord changes** | The ground stays, and what is generated around it fits the new chord | The ground goes along |
| **When you change a note** | It changes | The chords' basses become its own notes, with your change |

- **What you wrote stays, what is generated adapts.** Around, Lead in and a ground drawn with the knobs choose from the chord that is there. A note chosen by hand never moves by itself.
- **A bass note in the chord is an inversion, not a clash.** C under A♭ is named A♭/C in both tabs.
- **A note that isn't in the chord is marked and keeps playing.** It gets a dashed edge in both tabs, because it can be what you want. To settle it, leave it, **Move the bass** to the nearest note of the chord, or **Change the chord** to one that has it.
- **Replacing the bass is a choice of its own.** **Copy the chords'** writes their lowest notes over yours, and Undo brings yours back.
- **One bass at a time.** While this tab plays, the Chords tab leaves its own bass out. Mute this one to hear the other.
- **Each keeps its own length.** A bass of 2 bars under chords of 3 meets other chords each time, and the names follow.

## Chords over a bass

These are on the **Over bass** page of Chords. They go over this tab's notes, or over the chords' own bass when nothing is written here.

The same bass note means something else under every chord. So chords are grouped by what the note is in them, not by their names:

| The bass is | How it feels |
| --- | --- |
| The root | Settled |
| The third | Lighter, and wants to move |
| The fifth | Floats |
| The seventh | Pulls down |
| A color, such as the 9th | Open and vague |
| Not in the chord | Two things at once |

In each group, the chords whose voices move least from the chord before come first. One with notes outside the key has a dashed edge.

Over the whole bass, a search goes through every chord over every note and takes the path that costs least. Each way counts the cost differently:

| Way | What it looks for |
| --- | --- |
| Settled | The bass as the root |
| Smooth | The least movement of the voices |
| Floating | The bass as anything but the root |
| One note on top | The same top note over every chord |
| Open | Chords with no third |
| Out of the key | Notes from outside the key in every chord |

## Shape

| Knob | What it does |
| --- | --- |
| Moves | How many notes the ground has |
| Reach | How far from home it goes. At 0 it holds one note |
| Way | How it goes: free, step by step, down, up, by thirds, by fifths, always back home, two up and one down, wider and wider, or nested, which is the infinity series. Then out of the key, always by half steps, whole steps, minor thirds, major thirds or tritones. Those stay as they are under any chord |
| Dice | Another draw of the ground and the figure |
| Around | From only the ground's own note to others around it, the fifth and the seventh first |
| Jumps | How many hits go an octave up, those on weak steps first |
| Lead in | Ends each note of the ground on one that leads to the next: a step, a half step, its fifth, a half step over it, two half steps, two steps of the key, one from each side, or a run of four |
| Octave | Moves the 25 keys and the bass |
| Hits, Even, Length | How many hits, how evenly spread, and after how many steps they start over |
| Kick | 0 never plays with the kick, 50 doesn't listen to it, and 100 plays only with it, apart from the start of each note of the ground |
| Hold | From short to held |
| Slide | How many notes glide into the next |
| Accents | How many loud steps in a bar, spread evenly |
| Change | How much is new each round. At 0 it repeats |

When the bass follows the chords, Moves, Reach and Way rest. Kick rests while no kick plays on track 1 of Drums.

## Ideas

[Ideas](ideas.md#bass) says how its lists work and has every rule.

## What the numbers follow

Counted in sections of songs by Boards of Canada, Aphex Twin, Autechre, Thom Yorke and Radiohead, as others transcribed them:

| The bass of 3,249 chords is | Share |
| --- | --- |
| The root | 84% |
| The third | 10% |
| The fifth | 4% |
| The seventh | 2% |

| The bass moves, 2,015 times, by | Share |
| --- | --- |
| A whole step | 28% |
| A fourth or a fifth | 28% |
| A minor third | 15% |
| A half step | 11% |
| A major third | 10% |
| Nothing | 8% |
| A tritone | 1% |

Way at **free** moves with these shares. The groups that are rare in songs are shown as large as the common one, because they are the reason to start from the bass.

## Still to find out

- How slides play on a Digitone II and a Digitakt II, live and in a recording. A glide needs notes that overlap, and mono voices with portamento set to legato
- Whether the starting values are right by ear
- Which ideas are worth keeping by ear

## Sources

- [The bassline decides most of the groove in dance music, PsyPost](https://www.psypost.org/study-basslines-are-the-most-important-factor-in-groove-and-liking-of-electronic-dance-music/)
- [The same chords over other basses, Soundfly](https://flypaper.soundfly.com/write/songwriting-for-producers-relating-bass-lines-to-harmony/)
- [Slide, accent and octave on a TB-303, MusicRadar](https://www.musicradar.com/news/producers-guide-roland-tb-303)
- [Kick, octaves and long notes, Native Instruments](https://www.native-instruments.com/blogs/blog/how-to-write-a-bassline)
- [On the kick, between kicks and off the beat, MusicRadar](https://www.musicradar.com/how-to/how-to-program-drums-and-bass-to-work-well-together)
- [Walking, half-step and pedal basses under chords, Ethan Hein](https://www.ethanhein.com/wp/2024/identifying-harmonized-basslines/)
- [Glide on the Digitone II, Elektronauts](https://www.elektronauts.com/t/digitone-2-glide/234367)
