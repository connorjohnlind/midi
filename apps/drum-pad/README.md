# midi

Drums, bass, chords and evolving melodic lines, sent as MIDI from Chrome or Brave on an Android
phone to the Digitakt II or Digitone II. Without a box, it
plays [its own sounds](#play-it-without-a-box).

Open it at https://midi.connorlind.com.

## Set up the box

In Settings > MIDI Config (menu names can vary by OS version):

- **Port Config:** Input From includes USB when the box is on a USB cable (to the
  phone, or to the H4MIDI WC's USB host port), or MIDI when it is on a MIDI
  cable. Receive Notes on.
- **Sync (sequencer only):** Clock Send and Transport Send on, and Output To in
  Port Config includes the port the phone is on.
- **Channels:** tracks 1–16 on channels 1–16, the default.

## Connect

- **Wired:** USB-C on the phone to the box's USB port, with the phone as the USB
  host.
- **Bluetooth:** the phone reaches the box through a CME H4MIDI WC with the WIDI
  Core module installed.
  1. Connect the box to the H4MIDI WC and power it on. Its blue LED blinks
     slowly while it waits for a phone.
  2. In the MIDI BLE Connect app, scan, choose WIDI Core and accept pairing.
     Leave the app running.
  3. Open the page in Chrome and choose WIDI Core as the device. Chrome only
     lists Bluetooth devices Android has already connected.
  4. If the page plays but the box is silent, check in CME's
     HxMIDI Tools that Bluetooth is routed to the box's port.

**Connect MIDI** asks the browser for permission. After that the page connects by itself when it opens, and the button
becomes **Look for a box again** until a box is connected. Chrome finds a new box at once. Firefox only finds it when the
page opens, which is what the button does.

Tap Start on a tab and it waits for play on the box, then starts and stops with it. When
the box sends no clock, the page plays at its own tempo, set at the bottom. While a box sends one, that field shows
the box's tempo. A line under Start says what to do when the two can't play together.

**With more than one box connected,** the page follows the one that plays, until it stops. If the tempo it shows is
double the box's, two boxes send their clocks through the same port, such as an H4MIDI's: turn off Clock Send on one.

## Play it without a box

**Sound in this page** is in the device menu of every tab: a TR-808 on Drums, and a Rhodes on Bass, Chords and Melody.
It plays while no box is connected, also in browsers that can't send MIDI, such as those on an iPhone. A box that
you connect takes over, unless you chose Sound in this page yourself. The synth that
Windows always lists doesn't count as a box. The page remembers that for each tab.

| Track | Sound       | Track | Sound   | Track | Sound    | Track | Sound     |
| ----- | ----------- | ----- | ------- | ----- | -------- | ----- | --------- |
| 1     | Kick        | 5     | High conga | 9  | Maracas  | 13    | High tom  |
| 2     | Snare       | 6     | Clap    | 10    | Claves   | 14    | Low conga |
| 3     | Closed hat  | 7     | Rim     | 11    | Low tom  | 15    | Mid conga |
| 4     | Open hat    | 8     | Cowbell | 12    | Mid tom  | 16    | Cymbal    |

A drum that a [link](#open-a-song-from-a-link) names plays its own sound on any track. The page uses each channel
as you set it, without Auto. The sounds are about 6 MB, downloaded the first time they are needed.

## The screen

Every tab has the same parts in the same places. On a laptop they are two halves, and on a phone
the second is under the first. The halves are as high as the window, so a page fits a 13-inch laptop
without scrolling, and only long lists scroll, inside their half. Opening **Channels** adds
them under the page and scrolls to them, and the halves keep their height.

**On a phone, tap a half to use it.** Until then a finger on it scrolls the page and changes nothing. The one in use goes to the top of the screen and has a
bright border, and a finger moves its knobs and notes or scrolls what is inside. Tap beside it or scroll the page to let it
go. Each half fits the screen with the browser's bars in view, and its first and last rows stay while the rest scrolls. So do the
choices on Patterns, over the patterns.

- **Left: what the tab plays.** It stays the same on every page, and you can always change it by hand.
- **Right: pages of ways to work on it.** Going from one to another changes nothing you hear.

**Shape is the first page of every tab.** It has 16 knobs in four rows of four, like an
[E16](#show-the-knobs-on-an-oxi-e16), and suggests nothing. A place with no use stays empty, so a knob
is always where you left it. The pages after it have ideas to take, or other ways to get there.

Drag a knob up or down. A double tap puts it back, or presses it if it has nowhere to go back to.
Round buttons need one tap.

**The row of 16 at the bottom of every page is the box's tracks.** On Drums, each one is a track and its line. On the other
tabs, each one is the MIDI channel the tab plays on, and a letter or number marks what else of the tab plays there.
**Every tab starts on Auto:** all of it goes to the box's Auto Channel, which reaches whichever track is active. Tabs
and lines that play together on one box then share that track, so give them channels to hear each on its own. Tap a
channel to leave Auto, and **Auto** to go back. Drums has it under **Channels**, and its lowest notes still reach
every track.

**Each tab has its own device,** so drums can go to a Digitakt II and the rest to a Digitone II. Two boxes behind one
port, such as a Bluetooth adapter, both hear everything: give their tracks different channels.

**Bass, Chords and Melody start empty,** and nothing plays there until you write something: tap in a note, turn a knob,
throw the dice or try an idea. Drums starts with a beat. The page opens on the tab you used last, or on Drums if that
one is still empty.

**With,** under Start, plays the other tabs along, so you can hear a part where it belongs.

**The project's settings are at the bottom,** the same under every tab: the key, the tempo, the
open tab's device and when notes are sent to it. **Channels** opens the rest for each tab, and the controllers.

## Drums

Tap Start, then press play on the box. The drums follow the box's tempo, start, stop, continue and
song position, and keep playing while other tabs are open. If the box was already playing when the
page opened, stop it and press play again so the page knows where the bar starts.

The lines on the left are the same on every page. A line has no fixed instrument, only a track, 1 to 16. The 16 buttons under the
knobs choose the same line as its name on the left does. An empty button adds a line on that track, and
**Move to** sends the open one to another track.

**Each line has a mute and a bin,** at its right or, on a phone, beside its name. The bin removes
the line with everything it plays, and **Undo** brings it back. The last line can't be removed.

| Page          | What it is for |
| ------------- | -------------- |
| **Shape**     | The open line: 16 knobs, and nothing suggested |
| **Play**      | Whole beats under a finger, and the 16 knobs they are written from |
| **Anchor**    | Who fits around whom: one knob for the chaos of each track |
| **Chaos**     | Eight knobs that take the kit apart while it plays, and eight that change its hits, for every line, only the open one, or all the others |
| **React**     | Hits nobody would place: up to four reactions, where one line counts another's hits and does something each time |
| **Patterns**  | Try common figures of a genre one after the other, and send each part to the line you want |
| **Ideas**     | What one track or all of them can do next, in [lists that don't end](../../design/ideas.md#drums). Tap one to hear it and **Keep** it |

**Tap a square** to write a hit, an accent or a ghost, or to silence one. It stays at its place in the
line, whatever the knobs do, and has a dot. Tap it again to let go of it. A line has exactly
as many squares as steps, 16 to a row, so one of 11 steps shows 11. The colors say why each hit is there.

| Knob of a line | What it does |
| -------------- | ------------ |
| Hits           | How many steps are hit. It adds on strong steps first, also to an empty line |
| Even           | Moves the hits to where they are spread evenly, for a Euclidean rhythm |
| Length, Shift  | After how many steps the line starts over, up to 64, and how many steps later it starts |
| Drop           | Leaves hits out, the loudest ones last. The same bar always drops the same ones |
| Accent         | How far apart loud and soft are. At 50 they are as written |
| Late           | Plays the whole line up to half a step behind |
| Rolls          | Turns some hits into quick repeats |
| Ghosts         | Adds quiet hits in the gaps |
| Step           | How loud the square you tapped last is |
| Chaos          | How much the knobs of the Chaos page move this line. At 0 it stays as written |
| Swing          | Delays every second step of every line, and of the other tabs |

**New hits** draws the line again so that it moves the way it did: a line on the backbeat gets another
backbeat, and a busy one stays busy. **New beat** does it for every line.

**Play writes every track at once.** Tap a track's number over the field to hold that one as it is while the
rest change, and tap it again to let it go.

**Play and Anchor write whole beats from rules,** and nothing in them is a stored pattern. Slide over the
field: further right the beat breaks up, and further up it gets busier. Each square shows the beat it
plays, and a small move changes a few hits. They write on every line that doesn't stay, and only when
you turn something on these two pages. What you tapped by hand stays until you ask for a **New beat**.

| Play knob           | What it does |
| ------------------- | ------------ |
| Busy, Broken        | The two directions of the field |
| Apart               | From hits that land together to hits in each other's gaps |
| Gather              | From hits spread out to hits in bunches |
| Soft                | Adds quiet hits beside the loud ones |
| Weight              | Moves hits from the lines that drive and answer to the ones that flow and color |
| One                 | From a beat that avoids the first step to one that stands on it |
| Space               | Opens a hole of up to half a bar |
| Bars, Vary, Fill    | How long the phrase is, how far its later bars go from the first, and how full it ends |
| Cell                | Makes the lines with chaos start over after an odd number of steps, so they drift against the calm ones |
| Change, Rolls, Time | The same as on Chaos |

On **Anchor**, the anchor is written first, and each line fits around the ones before it. Double tap a
track's knob, or use the button, to make it the anchor. The knob is how far that line goes: 0 holds the
beat, 50 goes as far as Broken does, and 100 is as broken as it gets. A wild anchor pulls the others with it.
Each track also moves in some way, whatever sound it has: it **drives**, **answers**, **flows**,
**colors**, **chases**, fills **gaps**, **pulses**, **bursts**, or **stays**.

| A track  | What it does |
| -------- | ------------ |
| Drives   | Lands where the bar falls |
| Answers  | Comes back at the others |
| Flows    | Runs along |
| Colors   | Turns up where little happens |
| Chases   | Comes right after the hits of the tracks before it |
| Gaps     | Plays where they rest |
| Pulses   | Keeps a distance of its own, such as 3, 5 or 7 steps, across the bar |
| Bursts   | Says a lot at once, and then nothing |
| Stays    | Keeps what it plays, and the others fit around it |

The rules are in `packages/midi/src/engine/beatWriter.ts`.

| Chaos knob | What it does, from off to 100                                                      |
| ---------- | ---------------------------------------------------------------------------------- |
| Change     | Moves, adds and takes away hits, each bar from the one before, and how far from the pattern it can go |
| Loose      | Lets Change move hits on the beat too. The first hit of the first line always stays |
| Cut        | Swaps quarters of a bar, and sticks on a few steps, most often in every fourth bar |
| Rolls      | Turns some hits into quick repeats                                                 |
| Lengths    | Gives one line after another its own length, so they drift apart                   |
| React      | How often lines answer, double or leave room for each other. It also lets them fade in and out |
| Echo       | Repeats one line after another 3 steps later, softer each time                     |
| Time       | First each line gets its own time, so one rushes and another drags. Past 40, the bar also slows down and catches up |

**The first line leads.** The others listen to it, and Lengths and Echo leave it alone. An empty line
stays empty until you draw on it. **Mutate, Pocket, Dub, Drift, Stutter and Loose** set the eight knobs at once and leave the
hits alone. **Knobs on** and **Knobs off** compare the beat with and without them.

**A pattern plays exactly as it is,** with the Chaos knobs off. The first one you turn starts from there.
The patterns are common figures of each genre, written here, and not the beat of any one song:
`packages/midi/src/engine/drumPatterns.ts`. After those, the list goes on with the same figures over what other genres play, and
with figures made of the halves of two. A part alone, such as Hat, goes on the line that is open.

On **React**, a line counts up to 32 hits of another one, and then does one of these:

| Does | What happens |
| --- | --- |
| hits, joins | Hits two steps later, or together with it |
| rolls, 3s, echo | A quick roll, three hits over a beat, or three hits that fade, three steps apart |
| rests, stops | Silent for four steps, or until the bar ends |
| loud, soft | Accents or ghosts for half a bar |
| flips | Hits where it rested and rests where it hit, until the next beat |
| reset, back, stick | For half a bar it starts over, goes backwards, or repeats two steps |

**Loop** repeats these eight bars instead of going on. **Keep bar** writes the bar you hear into the lines
and takes the knobs off, without echoes, rolls or late hits but those of an idea you kept. **Undo** takes back the last 50 changes.
Nothing is random while it plays: the same lines and knobs always give the same bars, so a take can be
recorded again.

Channel and Pads play, under **Channels**, set what the pads send:

| Pads play           | Notes sent                            | On the Digitakt II                      |
| ------------------- | ------------------------------------- | --------------------------------------- |
| Tracks 1–16         | 0–15                                  | Each pad triggers its own track         |
| Channels 1–16       | Middle C, each pad on its own channel | Each pad plays the track on its channel |
| Notes from middle C | 60–75                                 | Pads play one sound up the scale        |

A Digitone II also [plays its tracks from notes 0–15](https://www.elektron.se/media/2026/11/Digitone-2-User-Manual_ENG_OS1.12_261125.pdf),
but each at its own default note. That suits drums. A part with pitches needs the track's channel or Auto.

## Open a song from a link

A link can carry drums, chords and melodies together after its `#`, which the browser
never sends to the server. The page shows them on their tabs and waits: it never starts
playing by itself. What you had on those tabs stays saved until you tap **Keep**, which
saves every part, and **Back to mine** returns to all of it. Changes to a link's parts are
saved only once you keep them.

```
https://midi.connorlind.com/#song?bpm=88&swing=58&BD=1,11&SD=5,13&chord=A2,A3,C4,E4,G4&lineA=1:A1:3,7:E2:2,11:G2:4:80
https://midi.connorlind.com/#drums?bpm=122&BD=1,5,9,13&CP=5:110,13:110&CH=1:60,3,5:60,7
https://midi.connorlind.com/#chords?bpm=84&chord=C2,G3,C4,Eb4,G4:16&chord=Ab1,Ab3,C4,Eb4,G4:16
```

| Part                       | In       | Meaning                                                                                                                              |
| -------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `bpm=122`                  | All      | A whole number from 30 to 300. Without it, the page keeps its own tempo. A box's clock always wins                                   |
| `swing=58`                 | All      | Percent from 50, straight, to 80, as Elektron boxes show it. Above 67, a triplet feel, it plays as 67                                |
| `steps=32`                 | Drums    | The drums' length in 16ths, up to 64. Without it, as many whole bars as the hits need                                                |
| `BD=1,5:60`                | Drums    | One drum and its steps, counted from 1. `:60` is a velocity from 1 to 127, or 100 without it                                         |
| `chord=C2,G3,C4,Eb4,G4:16` | Chords   | Five notes from low to high, the bass first, between E1 and E6, where C4 is middle C. `:16` is the length in 16ths, or 16 without it |
| `lineA=1:A1:3,7:E2:2:80`   | Melodies | The notes of line A: step, note, length in 16ths and velocity. Without the last two, 1 and 100. `lineB` is the second                |
| `lineSteps=48`             | Melodies | How long the lines loop, up to 128. Without it, 1, 2, 4 or 8 bars, the fewest that hold every start                                  |

- **`#song` takes any of the parts,** at least one. `#drums` and `#chords` take only their own.
- **Drums:** up to 16, each with its own name of up to six letters and one digit, starting
  with a capital. Each gets a line of its own. `src/tabs/drums/pattern.ts`
  lists the names the page knows and the track each plays. Change a drum's track on its line,
  and later links use it too.
- **Chords:** one to eight, in order. A length is a whole number from 1 to 64. Write sharps as flats, `Gb4` for F♯4, or as `F%234`.
- **Melodies:** one note at a time on each line, from C0 to G9, one start to a step. A note
  ends when the next one starts, if not before. They play as written, whatever the chords
  are. A line the link leaves out is muted.
- **Knobs:** the Drums knobs start off, so a link's drums play as written until you turn one.
  Every Melody knob works on a link's melodies, which also start exactly as written.
- **A link with a mistake opens nothing,** and the page says what is wrong with it.

## Bass

One line, one note at a time, on its own channel. The rules are in [`design/bass.md`](../../design/bass.md).

The strip at the top of the drawing is the **ground**: the notes the bass rests on, as wide as they are long, each with the chord
over it. Tap one to open and hear it. Under it is one bar of the bass as it is heard, then the kick and the bass in steps.

- **Tap** an empty place to add a note, and a note to take it out. **Drag** a note to move it, or its end to
  change its length. Your notes have a small diamond and move with the ground.
- **A line between two notes** is a slide. Set the sound on the box to mono, with portamento that glides only
  between notes that overlap.
- **Own notes** writes the ground here, and a chord never changes it. **Follow chords** rests on the lowest notes of
  the Chords tab. Change a note there and they become the bass's own.
- **A dashed note isn't in the chord over it.** It still plays. Open it on **Ground** to leave it, **Move the bass** or
  **Change the chord**.
- **While the bass plays, the chords leave their own bass out.** Mute it to hear theirs.
- **Dice** draws another bass with the same knobs, **Clear** takes out the notes you placed, and **Find chords** opens
  chords to put over it, in the Chords tab.

| Page       | What it is for |
| ---------- | -------------- |
| **Shape**  | Where the bass goes, what it plays around that, its rhythm and its touch |
| **Ground** | The notes it rests on by hand: a keyboard for each, and its length. **Copy the chords’** writes their lowest notes over yours |
| **Ideas**  | What a bass can do next, in [lists that don't end](../../design/ideas.md#bass): with the kick, its rhythm, its ground, the notes around that, and its touch. Tap one to hear it and **Keep** it |

## Record into the box

Record plays one clean cycle for the box to record
while it keeps looping. Leave the box in live recording, and the page does the timing.

On a Digitakt II, for drums, once:

1. Give the pattern as many steps as Record has bars: 16 for each. The longest is 128.
2. In Settings > MIDI Config > Port Config, turn on Receive Notes.
3. Leave Pads play on the Drums tab on Tracks 1–16. It sends the box's lowest notes, one for
   each track, so every line records on its own track. Channel doesn't have to be the box's
   Auto Channel.
4. Hold **RECORD** and press **PLAY** to start live recording.

On a Digitone II, once:

1. Set the pattern to the loop's length: 16 steps for each bar.
2. Turn off Live Rec Overdub in Settings > Personalize, so new notes replace old ones.
3. Hold **RECORD** and press **PLAY** to start live recording.

Bass, chords and melodies on **Auto** record onto whichever track is active, such as a melodic preset on the
Digitakt II. Each tab's **Auto Channel,** under **Channels**, must match the one in the box's Settings > MIDI Config >
Channels.

Then, whenever a part is ready:

1. Tap **Record**, beside Start. The button counts down to the top of the loop, shows each
   bar as the page plays one cycle, then the page goes silent. Tap it before then to cancel.
   If the part was playing from Start, Record takes over from it there.
2. The box plays the part back. Change it, and tap **Again** for a new take.

- **Old notes stay on steps the new part doesn't use,** and no MIDI message clears them.
  Hold **NO** and the track's TRIG key for one loop to erase them, then record.
- **The box records everything it hears,** so tapped chords, ideas and Start are recorded
  too while live recording is on.
- **Timing:** a take uses the device's Send notes setting. At 0, a note leaves the page only
  after its step's clock has arrived, so it records on its step without quantizing. Setting
  notes earlier can move them ahead of it.
- **Swing:** a take includes the page's swing, and with quantizing off the box records it as
  micro timing. Set swing on the page or in the box's pattern, not both.
- **Chords:** every chord strikes all its notes, whatever Notes that stay says, because the
  box keeps one length for all the notes of a step. A voice that lingers is recorded from
  where it arrives. The Play knobs are recorded as you hear them. After a take, Melody keeps following
  the chords.
- **Drums:** a take is what the lines would play at that place in the song, with every
  change as it falls. The box then repeats exactly that.
- **Drums, Bass and Melody:** Bars, beside Record, sets how long the take is, from 1 to 8. Mute a line to leave it out.
- **If the box restarts or the page is hidden** during a take, it waits and starts over.

## Play it from a knob controller

A controller with 16 knobs, such as the OXI E16, can turn the page's knobs. It is
optional. Once one is connected, **Knob controller** at the bottom of the page picks it.

| Channel | Knobs                                                                                                                            |
| ------- | -------------------------------------------------------------------------------------------------------------------------------- |
| 1       | Drums, Chaos: 1 to 8, in the page's order                                                                                        |
| 2       | Melody line A: 1 to 16, as on [an E16](#show-the-knobs-on-an-oxi-e16)                                                          |
| 3       | Melody line B: 1 to 16                                                                                                         |
| 4       | Chords, Play: Hits, Start, Pace, Drop, Swing, Accent, Gate, Strum, Color, Spread, Linger, Register, Mutate, Shade, Drift, Voices |
| 5       | Chords, Write: 1 to 16                                                                                                           |
| 6       | Mix: mutes, on every tab                                                                                                         |
| 7, 8    | Melody, the notes of the bar on line A and on line B: turn to change the note, press to take it out                            |
| 9, 10   | Melody, the lengths of those notes, for line A and line B                                                                      |

- **CC 102 to 117** are knobs 1 to 16. **Learn turns** takes any others: turn each knob
  in order.
- **Knobs send** says how: positions, or steps up and down. With positions, the page
  sends its values back so the controller can follow. If it can't, a knob takes over once
  it reaches the page's value, so nothing jumps.
- **Learn presses** sets up pressing the knobs: press each one in order. A press resets
  its knob. On
  the Write page a press does what a double tap does on the page.
- **The Write page works best with steps,** because its knobs have no ends. With positions,
  every four are one step, and a knob stops at its own end.
- **The controller's clock is ignored,** so the page keeps following the box.

- **On the Mix channel,** turning left mutes a part, turning right brings it back, and a press
  switches it. Drums start at knob 1. The other tabs end at knob 15, and knob 16 turns
  everything back on.
- **A controller plugged into the box's own interface,** such as an H4MIDI over Bluetooth,
  arrives on the box's port. Choose **Through** and its name. Only the knobs' messages are taken
  from it, so set **Knobs send** to steps, turn off the controller's clock, and route it to
  Bluetooth only, not to the box.

### Show the knobs on an OXI E16

**E16 screen** shows the open tab on the E16's own screen and rings, in the Remote Mode of
OXI's firmware. Nothing is installed on it, and its own scene comes back when you turn this
off or close the page. Chrome asks for one more permission the first time. Use the E16's
first USB port.

| Do            | What happens                                                                   |
| ------------- | ------------------------------------------------------------------------------ |
| Turn a knob   | Changes its value, shown at the top of the screen                              |
| Tap a knob    | Its own action, such as choosing a line                                        |
| Hold a knob   | Resets it                                                                      |
| Hold and turn | Its second value, when it has one. **More** has the same values as plain knobs |
| Tap Shift     | Goes between playing and writing                                               |
| Hold Shift    | Shows the map. Press a knob to go there                                        |

| Map                       |                 |                              |        |
| ------------------------- | --------------- | ---------------------------- | ------ |
| Drums                     | Bass            | Chords                       | Melody |
| Mix                       | Core            | Write                        | More   |
| Play this tab, or stop it | Record this tab | Play every tab, or stop them |        |

**Core is the Shape page** of each tab, with every knob in the same place as on the screen. **Write** is
Chaos on Drums, a knob for each note of the bar on Melody, and Pulse on Chords. On a note, turn for the
pitch, tap to take it out, hold and turn for its length, and hold to pin it. Play, Anchor, React, Patterns
and the pages with ideas need the screen.

- **Not tried on a real E16 yet.** It was built from OXI's protocol and tested against a
  simulated one. If the E16 doesn't answer, its plain scene goes on working as above.
- **Over Bluetooth** the message with the names may be too long for some adapters. The rings
  and knobs still work, and the page shows the names.

## Timing

**Send notes** sets how many milliseconds early or late notes go out. Every device starts
at 0, and the page remembers your setting for each one in this browser. If recorded hits
show micro timing, change it until they land on the grid. Record uses it too.

As a starting point, 22 ms earlier put a Digitakt II on the grid through a WIDI Core over
Bluetooth.

The very first step after pressing play is always late by the delay, because the
phone only hears about the start once it has happened. To record without it, let the
pattern play through once, then start live recording while it is playing.

## Write chords

The Chords tab builds a loop of one to eight chords and plays it on your synth. The
page plays its own Rhodes when no synth is connected. Set the synth's
track to play chords, and its channel to the tab's, 4 to start with.

Two views show the same loop, and the switch above them changes between them:

- **Pianos:** three of 25 keys, like a small keyboard: melody, harmony and bass. Each names
  its range, so you can set yours to the same octave.
- **Roll:** the whole loop on a piano roll, with the bass in its own part below. A note
  that stays from one chord to the next is one bar.

The names are those heard with the bass. The row under the drawing has the notes of the **Bass** tab, dashed where
the chord doesn't have them. Tap one to open it there.

In both, tap a chord's name to select and hear it. Drag a note to move that voice, or tap
where it should go. Press and hold a note to pin it, so every tool leaves it alone.

- **Below the chords:** move the selected chord left or right, add a copy after it, delete
  it, or undo any change.
- **Sections:** the letters above the chords, up to eight loops. **New B** starts the next section from the
  selected chord and leaves the others as they are. **Delete** takes the open one out. Each has its own Undo,
  which also brings back a deleted one.
- **Chord length:** drag the selected chord's right edge, or turn Length. It can be any
  number of 16ths up to 64.
- **Loop length:** Bars, beside Record, in bars of 16 steps, from 1 to 8 or 16. Set it to match the box's
  pattern; it never changes by itself. **Fit chords** makes the loop exactly as long as its
  chords, so 7 and 11 steps loop every 18. In bars, the last chord holds to the end, and chords past the
  end are dimmed and aren't played. A loop from a link opens at the whole bars that hold its
  chords.
- **You can change the loop while it plays.** Change a chord's length, the bars or Pace, or
  add, move or delete a chord, and the loop stays on the chord it is on and carries on from
  there. A deleted chord makes way for the next one. When the song starts over, so does the
  loop, and Stop then Start puts it back in step with the song.
- **Sections trade places in time:** the one you open carries on from the same step after
  its top, so you compare the same moment. One that is shorter wraps around.
- **Notes that stay,** under Channels: a note shared by two chords keeps ringing, or is struck again.
  Choose the second for sounds that fade while a key is held.

- **Voices,** under Channels: all on one channel, or a channel each, counted up from the first. Drift needs
  a channel each.

- **Mute,** the speaker above the chords, silences the chords. Record still records them.

While the loop plays, the Melody tab follows its chords, muted or not.

### Pianos

- **On a phone one is open** and the other two are strips. Tap a strip to open it. Choosing
  the bass with a knob opens its piano too. On a laptop all three are open.
- **Harmony** has the four voices and **Bass** the lowest note. **The dots** above every piano mark
  the notes of the project's key, the same distance apart and in the middle of each key. An arrow goes from dot to dot for each voice that moves from the
  chord before. A note outside the key gets a ring while it is used.
- **The numbers on the keys** count from the chord's root, such as 1, ♭3 and 5.
- **Melody** lights what the Melody tab plays, brighter on a note of the chord. The numbers mark
  the chord's notes, so you can play along.
- **The octave follows the selected chord.** − and + move it until you select another. An arrow
  beside the piano's name says that a note lies past the 25 keys. It always sounds where it was written.
- **While the loop plays,** the pianos stay on the chord you chose, and the line over the chord names shows
  which one sounds.

### Pages

Turn a chord by ear on **Shape**, then tap **Ideas for the next**. On **Write**, **Shape** and the
chord's name goes back.

| Page      | What it is for |
| --------- | -------------- |
| **Shape** | 16 knobs for the open chord, or for **Every chord** at once |
| **Write** | One chord at a time, one decision at a time. A tap plays an option, and **Keep** takes the chord |
| **Over bass** | Chords over the bass that is there, in rows by what its note is in them, or for the whole loop |
| **Pulse** | When the chords are struck |

| Knob of Shape    | What it does to the open chord |
| ---------------- | ------------------------------ |
| Voice 1 to 4, Bass | Moves one note. A tap pins it, so nothing else moves it |
| Root             | Another root, with the nearest notes |
| Color            | From bare to rich: the chord types on its root |
| Shade            | The same chord from darker and brighter scales |
| Register, Spread | Turns the voices over, one at a time, and lays them from close to wide |
| Shift            | Moves the whole shape |
| Linger           | How long the voice you touched last stays on the chord before. The knob says which |
| Length, Strum    | How long it lasts, and its voices one after the other |
| Chord, Add chord | Which chord is open, and a copy of it to go on from |

With **Every chord**, the same places do the same to all of them while the loop plays. **Keep** writes
that into the loop. Going back to one chord, or to Write, keeps it too.

**Write has three parts.** **This chord** changes the open one, **Next chord** makes the one after it, and
**Whole loop** changes every chord at once. The first two have a lane for each decision:

| Lane       | What you choose |
| ---------- | --------------- |
| **Key**    | The key from this chord on, or any of 18 modes. The card says what the chord becomes there |
| **Root**   | Where it goes: steps of the key, chords that lead to the next one or to home, ideas from the chord before, chords borrowed from other modes, and every kind on any root |
| **Kind**   | Minor, major, dominant, sus, fifth, diminished or augmented, or another third, fifth or seventh |
| **Color**  | One added note or several, a triad on top, a whole scale, two chords at once, or no center at all |
| **Bass**   | The note at the bottom: one of the chord's, the one before held, a step on the way to the next, or any other note |
| **Top**    | The note on top, by how it moves from the top note before, or a new color |
| **Spread** | How much air is between the voices, and which note the hand stands on |

**Each lane starts simple and goes further the lower you look.** Tap a heading to go to another group.
The same chord can be in several lanes.

**The lanes stack.** Each card is the chord you are making with only that decision changed, so a bass on the
third stays on the third when you change the root. Open the lanes in any order, and go back to any of them.
A dim value is one you left open: the page fills it in with the shortest way from the chord before.
A tap plays the chord before and then the new one. The list stays put while you try one card after
another. **Keep** writes the chord and goes on from it, so you can add one color after another. On Next chord it goes on to
the next. **Cancel** drops every decision since the last Keep. Point at a card to read what it does, or see
[what each lane reads and each word means](../../design/chords.md#the-lanes-of-write).
Nothing is looked up. The page works the options out from the notes you have, by the rules in
`src/tabs/chords/lanes.ts`, `colors.ts` and `ideas.ts`, again after every change.

| Knob of Pulse | What it does |
| ------------- | ------------ |
| Hits, Loop    | How many strikes, and the steps before they start over |
| Even, Shift   | How evenly they are spread, and how many steps later they start |
| Change        | How much is new each bar |
| Apart         | Splits the voices between the strikes |
| Ring, Echo    | How long a strike lasts, and how often it repeats |
| Push          | Chords before or after the beat |
| Dice          | Turn for another rhythm |

Tap a step under the chords to strike there. With no hits, each chord is held from its start.

Drift bends pitch, so it assumes the synth's bend range is two semitones.

## Melody

Four lines, A to D, each with its own channel and mute. C and D start muted. **All** beside them makes
ideas and knobs work on every line that plays. The rules are in
[`design/melody.md`](../../design/melody.md).

The drawing is one bar of the line on 25 keys, as it is heard:

- **Tap** an empty place to add a note, and a note to take it out. **Drag** a note to move it, or
  its end to change its length. A note you place gets a small diamond and never moves by itself.
- **A note drawn as an outline** was added by a change. Tap it to make it yours.
- **The rows of squares** show where all four lines play, with as many squares as a line has steps. One
  longer than a bar shows the 16 that play. Tap a name to open that line, and a square
  to add or take out a hit.
- **Dice** draws the line again with the same knobs, **Keep** makes the round that plays the one the
  next ones start from, and **Undo** goes back up to 40 changes.

| Page      | What it is for |
| --------- | -------------- |
| **Shape** | A generator: a few pitches that turn over a rhythm of another length. The buttons under it open the other pages |
| **Keys**  | Which notes the line may play over each chord. Tap a button such as **Colors** or **Out** again for another way to fill it |
| **Ideas** | Changes to the line you have, or to all of them together, in [lists that don't end](../../design/ideas.md#melody-this-line). A tap plays one, and **Keep** takes it |

| Knob of Shape          | What it does |
| ---------------------- | ------------ |
| Notes                  | How many pitches there are before they come again. At 1 it is a pulse |
| Spread                 | How far apart they lie, from one note to the full 25 keys |
| Path                   | How they are ordered: up, down, both, in jumps, step by step, anywhere, and [stranger orders](../../design/melody.md#shape) |
| Each                   | How many hits stay on a pitch before the next |
| Octave                 | Moves the 25 keys and the line |
| Color                  | From the chord's own notes, through the scale, to the open notes around it |
| Chords                 | What happens when the chord changes: never move, soften clashes, only chord notes, or go with them, and on to [lines that leave them](../../design/melody.md#shape) |
| Dice                   | Turn for another draw, and back for the one before |
| Hits, Even             | How many hits, and how evenly they are spread |
| Length, Later          | How long the line is before it starts over, and how many steps later it starts |
| Hold, Accents          | From short to held, and how many loud hits over their own loop |
| Change                 | How much is new each round. At 0 the line repeats |
| Listens                | Keeps to its own rhythm, between the hits of the other lines, with them, or right after them |

**Keys has a 25-key keyboard for each chord of the loop.** The chord's notes are tinted and numbered from its
root, and a dot above marks each note of its scale. Tap a chord's name to open and hear it.

- **Light the keys the line may play** while that chord is there, as many as you like and
  in any order. Tap one again to take it out. The buttons light many at once, for the open chord or
  for every chord: **Chord**, **Scale**, **Colors**, **Five**, **Above**, **Out**, **All** and **None**. A chord with none lit plays from the knobs of Shape.
- **The knobs** are those of Shape that say how the line goes through the lit notes. Notes is how long the
  pattern is, and Path its order. Change draws on the lit notes too. Spread, Color and Chords have no say
  over a chord with notes lit.
- **The lit notes go with their chord** when you move, copy or change it. They count where the chords are,
  also while the chords are silent.

A MIDI keyboard connected to the phone or computer lights the keys of the open chord while this page is open. If it arrives
through the box's port, choose its channel under **MIDI keyboard** under Channels.

## Findings

The live page plays the hardware from a real phone. The table fills in once each
connection is confirmed separately.

| Check                            | Wired      | Bluetooth                                       |
| -------------------------------- | ---------- | ----------------------------------------------- |
| Box plays the notes              | Not tested | Works                                           |
| Delay feels playable             | Not tested | Not tested                                      |
| Sequencer follows clock and play | Not tested | Works                                           |
| Delay with nothing sent early    | Not tested | About 22 ms (1/192 late at 60 BPM, 1/128 at 85) |
| Screen off or app in background  | Not tested | Not tested                                      |
| Connection dropped and restored  | Not tested | Not tested                                      |

## Develop

- `npm run dev` serves the page at `http://localhost:5173`, where Chrome allows MIDI.
- `src/TabPage.tsx` is the one layout of every tab, and `src/KnobPanel.tsx` its right half.
- `src/surface.ts` shows each tab's knobs on the page, on an E16 and on the Mix channel. A tab describes
  its knobs and mutes once, with `registerSurface` in its `controls.ts`.
- `src/tabs/` holds one folder for each tab. They share the box, clock, swing and
  harmony in `src/services.ts`, and take the rest from
  [`packages/midi`](../../packages/midi/README.md) and [`packages/ui`](../../packages/ui/README.md).
- Merging a change to `main` publishes it to https://midi.connorlind.com
  (`.github/workflows/deploy.yaml`).
