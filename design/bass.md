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
| Way | How it goes: free, step by step, down, up, by thirds, by fifths, or always back home |
| Dice | Another draw of the ground and the figure |
| Around | From only the ground's own note to others around it, the fifth and the seventh first |
| Jumps | How many hits go an octave up, those on weak steps first |
| Lead in | Ends each note of the ground on one that leads to the next: a step, a half step, or its fifth |
| Octave | Moves the 25 keys and the bass |
| Hits, Even, Length | How many hits, how evenly spread, and after how many steps they start over |
| Kick | 0 never plays with the kick, 50 doesn't listen to it, and 100 plays only with it, apart from the start of each note of the ground |
| Hold | From short to held |
| Slide | How many notes glide into the next |
| Accents | How many loud steps in a bar, spread evenly |
| Change | How much is new each round. At 0 it repeats |

When the bass follows the chords, Moves, Reach and Way rest. Kick rests while no kick plays on track 1 of Drums.

## Ideas

An idea is a rule for what a bass does, applied to the bass that is there. None is a line of its own, so the same idea gives another result for every bass, beat and progression.

- **Each changes one thing.** The ideas in Where it goes only move the ground, and the others only change the figure. The knobs keep working on what comes out, and Hits, Length or Dice draws the rhythm again.
- **Only what you would hear is listed.** An idea that leaves the bass as it is, or sounds the same as another, is left out.
- **Nothing is written until Keep.** A tap plays the idea, and the next one starts from the same bass, not from the idea before. Cancel or Undo brings the bass back. Going to another page keeps what is heard.
- **Others does the same ideas in another way:** another distance from the kick, another way for the steps, another chord note.

**With the kick.** These need a kick on track 1 of Drums.

| Idea | The rule |
| --- | --- |
| Between the kicks | Never on a kick |
| On the kick | Only on a kick, apart from the start of each note of the ground |
| Right behind it | 1, 2 or 3 steps after each kick |

**Room and time**

| Idea | The rule |
| --- | --- |
| Skip the one | The first beat empty, and then the hits that were there |
| Off the beat | Hits only between beats |
| Half as much | Keeps the half of its hits on the strongest steps |
| Wait, then move | A long note, and two or three near the end of the bar |
| Every other bar answers | Twice as long. The second bar holds one note and plays only its second half |
| In threes | Groups of three steps against the four of the beat |
| Steady | Every 1, 2 or 4 steps |
| Shorter than the bar | Starts over after 10, 12 or 14 steps, so it takes a few bars to line up again |

**Where it goes.** These move the ground. Used while the bass follows the chords, they turn into its own notes.

| Idea | The rule |
| --- | --- |
| One note under it all | The first note under everything, which is a pedal |
| Small steps | The nearest other note of each chord, down or up, which makes inversions. With no chords, the next note of the key |
| Down by half steps | A half step down each time, in the key or not |
| Move early | Each change 1, 2 or 4 steps before its time |
| Move half as often | Every second note stays for two |
| On the thirds, fifths or sevenths | That note of each chord after the first |
| Move twice as often | Another note of the chord half way through each |

**Around its note**

| Idea | The rule |
| --- | --- |
| Only its note | No other notes and no octaves |
| Octaves | The same note low and high |
| Further around | More of Around |
| Point at the next | Another Lead in |

**Touch**

| Idea | The rule |
| --- | --- |
| Long and low | The two strongest hits of a bar at most, held, on the ground's own note |
| Short | As short as Hold goes |
| Slide through | Most notes glide into the next |
| Lean on a few | 1, 2 or 5 loud steps in a bar |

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
