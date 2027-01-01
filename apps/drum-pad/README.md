# midi

Drums, evolving melodic lines and chords, sent as MIDI from Chrome or Brave on an Android
phone to the Digitakt II or Digitone II. The app sends MIDI only and makes no sound.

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

Tap Start on a tab and it waits for play on the box, then starts and stops with it. When
the box sends no clock, the page plays at its own tempo, set at the bottom. A line under
Start says what to do when the two can't play together.

## The screen

Every tab has the same parts in the same places. On a laptop they are two halves of one size,
and on a phone the second is under the first.

| Left: what the tab plays                    | Right: the 16 knobs                              |
| ------------------------------------------- | ------------------------------------------------ |
| **A** and **B**, what is open, and its mute | The page of knobs                                |
| The steps, notes or pianos                  | Four rows of four, in the places an E16 has them |
| The buttons that change it                  |                                                  |

The knobs have four pages, the same as on [an E16's screen](#show-the-knobs-on-an-oxi-e16), and
the two change together:

- **Core** shapes what plays. **Write** has a knob for each step or note, or for the chosen chord. On Drums it holds the Chaos page.
- **More** has the second values, and **Mix** mutes any line of any tab.

Drag a knob up or down. A double tap puts it back, or presses it if it has nowhere to go back
to: a note becomes a rest, and a voice is pinned. Round buttons need one tap.

The knobs are there to mirror an E16. What is easier with a finger or a mouse has its own
control: tap the squares to write steps, and pick chords on **Doors**, the page before the knobs
on the Chords tab.

**The project's settings are at the bottom,** the same under every tab: the key, the tempo, the
device and when notes are sent. **Channels** opens the rest for each tab, and the controllers.

## Drums

Tap Start, then press play on the box. The drums follow the box's tempo, start, stop, continue and
song position, and keep playing while other tabs are open. If the box was already playing when the
page opened, stop it and press play again so the page knows where the bar starts.

The lines on the left are the same on every page. A line has no fixed instrument: **Add line** makes an
empty one, up to 16, and you point it at any track and name it if you like. The pages on the right are
ways to paint on those lines. Changing page changes nothing you hear.

| Page          | What it is for |
| ------------- | -------------- |
| **Line**      | Everything about the line you tapped on the left: its name, the track it plays and its ten knobs |
| **Play**      | Whole beats under a finger, and the 16 knobs they are written from |
| **Anchor**    | Who fits around whom: one knob for the chaos of each track |
| **Chaos**     | New beat draws hits for the whole kit, and eight knobs take them apart while they play, for every line, only the one you tapped, or all the others |
| **React**     | Make one line count another's hits, and do something each time. It draws the whole round, and says how many bars to record |
| **Patterns**  | Try common figures of a genre one after the other, and send each part to the line you want |
| **Together**  | One gesture for many lines: lengths that drift apart, hits in each other’s gaps, how much and how evenly they play |

**Tap a square** to write a hit, an accent or a ghost, or to silence one. It stays at its place in the
line, whatever the knobs do, and has a dot. Tap it again to let go of it. A line longer than a bar shows
a row for each bar, up to four. A blue edge shows where a line of an odd length starts over, and the
colors say why each hit is there.

| Knob of a line | What it does |
| -------------- | ------------ |
| Hits           | How many steps are hit. It adds on strong steps first, also to an empty line |
| Even           | Moves the hits to where they are spread evenly, for a Euclidean rhythm |
| Length, Shift  | After how many steps the line starts over, up to 64, and how many steps later it starts |
| Swing          | Delays every second step of every line, and of the other tabs |
| Drop           | Leaves hits out, the loudest ones last. The same bar always drops the same ones |
| Accent         | How far apart loud and soft are. At 50 they are as written |
| Late           | Plays the whole line up to half a step behind |
| Rolls          | Turns some hits into quick repeats |
| Chaos          | How much the knobs of the Chaos page move this line. At 0 it stays as written |

**New hits** draws the line again so that it moves the way it did: a line on the backbeat gets another
backbeat, and a busy one stays busy. **New beat** does it for every line.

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
**colors**, or **stays** as it is while the others fit around it.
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
stays empty until you draw on it. **Mutate, Pocket and Dub** set the eight knobs at once and leave the
hits alone. **Knobs on** and **Knobs off** compare the beat with and without them.

**A pattern plays exactly as it is,** with the Chaos knobs off. The first one you turn starts from there.
The patterns are common figures of each genre, written here, and not the beat of any one song:
`packages/midi/src/engine/drumPatterns.ts`. A part alone, such as Hat, goes on the line that is open.

**Loop** repeats these eight bars instead of going on. **Keep bar** writes the bar you hear into the lines
and takes the knobs off, without echoes, rolls or late hits. **Undo** takes back the last 50 changes.
Nothing is random while it plays: the same lines and knobs always give the same bars, so a take can be
recorded again.

Channel and Pads play, under **Channels**, set what the pads send:

| Pads play           | Notes sent                            | On the Digitakt II                      |
| ------------------- | ------------------------------------- | --------------------------------------- |
| Tracks 1–16         | 0–15                                  | Each pad triggers its own track         |
| Channels 1–16       | Middle C, each pad on its own channel | Each pad plays the track on its channel |
| Notes from middle C | 60–75                                 | Pads play one sound up the scale        |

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
  Every Melodics knob works on a link's melodies, which also start exactly as written.
- **A link with a mistake opens nothing,** and the page says what is wrong with it.

## Melodics

Four lines, A to D, each with its own tune, channel and mute. C and D start muted. **All**
beside them makes ideas and knobs work on every line that plays. The rules are in
[`design/melodics.md`](../../design/melodics.md).

The drawing is one bar of the line on 25 keys, as it is heard:

- **Tap** an empty place to add a note, and a note to take it out. **Drag** a note to move it, or
  its end to change its length. A note you place gets a small diamond and never moves by itself.
- **A note drawn as an outline** was added by Density or a change. Tap it to make it yours.
- **The rows of squares** show where all four lines play, so you can see how they fit. Tap a
  name to open that line, and a square to add or take out a hit.
- **New** plays another tune, **Keep** makes the round that plays the tune the next ones start
  from, and **Undo** goes back up to 40 changes.

Three pages work on the same lines, and opening another changes nothing you hear:

- **Ideas:** a tap plays one, another tap keeps it. **New** offers nine kinds of tune, **Notes** and
  **Rhythm** take yours somewhere new, and **Lines** writes several lines from it or plays them
  against each other. **Others** makes the same ideas in another way, as often as you like.
- **Knobs:** sixteen of them, to turn while it plays, a row each for the notes, the way through them,
  the rhythm, and how it lives. **Change** sets how much is new each round, and at 0 the line
  repeats. Back at its start, a knob leaves the tune as it was.
- **Keys:** with **Give it notes**, tap up to eight notes in the order you want, and the line turns
  them over the rhythm it has. With **Play along**, a key writes a note where the song is, or at the
  cursor while nothing plays. A MIDI keyboard connected to the phone or computer does the same while
  this page is open. If it arrives through the box's port, choose its channel under **MIDI keyboard**
  under Channels.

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

For chords and melodies on either box, set the tab's channel to the box's Auto Channel, in
Settings > MIDI Config > Channels, to record onto whichever track is active, such as a melodic
preset on the Digitakt II.

Then, whenever a part is ready:

1. Tap **Record**, beside Start. The button counts down to the top of the loop, shows each
   bar as the page plays one cycle, then the page goes silent. Tap it before then to cancel.
   If the part was playing from Start, Record takes over from it there.
2. The box plays the part back. Change it, and tap **Again** for a new take.

- **Old notes stay on steps the new part doesn't use,** and no MIDI message clears them.
  Hold **NO** and the track's TRIG key for one loop to erase them, then record.
- **The box records everything it hears,** so tapped chords, Doors and Start are recorded
  too while live recording is on.
- **Timing:** a take uses the device's Send notes setting. At 0, a note leaves the page only
  after its step's clock has arrived, so it records on its step without quantizing. Setting
  notes earlier can move them ahead of it.
- **Swing:** a take includes the page's swing, and with quantizing off the box records it as
  micro timing. Set swing on the page or in the box's pattern, not both.
- **Chords:** every chord strikes all its notes, whatever Notes that stay says, because the
  box keeps one length for all the notes of a step. A voice that lingers is recorded from
  where it arrives. The Play knobs are recorded as you hear them. After a take, Melodics keeps following
  the chords.
- **Drums:** a take is what the lines would play at that place in the song, with every
  change as it falls. The box then repeats exactly that.
- **Melodics and Drums:** the menu beside Record sets the bars. Mute a line to leave it out.
- **If the box restarts or the page is hidden** during a take, it waits and starts over.

## Play it from a knob controller

A controller with 16 knobs, such as the OXI E16, can turn the page's knobs. It is
optional. Once one is connected, **Knob controller** at the bottom of the page picks it.

| Channel | Knobs                                                                                                                            |
| ------- | -------------------------------------------------------------------------------------------------------------------------------- |
| 1       | Drums, Chaos: 1 to 8, in the page's order                                                                                        |
| 2       | Melodics line A: 1 to 16, as on [an E16](#show-the-knobs-on-an-oxi-e16)                                                          |
| 3       | Melodics line B: 1 to 16                                                                                                         |
| 4       | Chords, Play: Hits, Start, Pace, Drop, Swing, Accent, Gate, Strum, Color, Spread, Linger, Register, Mutate, Shade, Drift, Voices |
| 5       | Chords, Write: 1 to 16                                                                                                           |
| 6       | Mix: mutes, on every tab                                                                                                         |
| 7, 8    | Melodics, the notes of the bar on line A and on line B: turn to change the note, press to take it out                            |
| 9, 10   | Melodics, the lengths of those notes, for line A and line B                                                                      |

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
  switches it. Drums start at knob 1. Melodics and Chords end at knob 15, and knob 16 turns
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

| Map                       |                 |                              |     |
| ------------------------- | --------------- | ---------------------------- | --- |
| Drums                     | Melodics        | Chords                       | Mix |
| Core                      | Write           | More                         |     |
| Play this tab, or stop it | Record this tab | Play every tab, or stop them |     |

| Drums | | | |
| --- | --- | --- | --- |
| 1 Hits | 2 Even | 3 Length | 4 Shift |
| 5 Swing | 6 Drop | 7 Accent | 8 Late |
| 9 Rolls | 10 Chaos | 11 Line. Tap: mute | 12 Track |
| 13 New hits | 14 Add line | 15 Keep bar | 16 Undo |

| Drums, Write | | | |
| --- | --- | --- | --- |
| 1 Change | 2 Loose | 3 Cut | 4 Rolls |
| 5 Lengths | 6 React | 7 Echo | 8 Time |
| 9 Mutate | 10 Pocket | 11 Dub | 12 Knobs on or off |
| 13 Loop | 14 New beat | 15 Keep bar | 16 Undo |

On Melodics, turn 1 to hear one idea after another from the group that is open, and tap it to keep
the one that plays. Writing has a knob for each note of the bar: turn for the note, tap to take it
out, hold and turn for its length, and hold to pin it.

| Melodics                                 |                                       |                        |                                                      |
| ---------------------------------------- | ------------------------------------- | ---------------------- | ---------------------------------------------------- |
| 1 Idea, tap to keep                      | 2 New tune                            | 3 Leaps                | 4 Color, second: what happens when the chord changes |
| 5 Octave                                 | 6 Density, second: what it listens to | 7 Even                 | 8 Length                                             |
| 9 Later                                  | 10 Note loop                          | 11 Accents             | 12 Give way to full drums                            |
| 13 Change, second: notes, rhythm or both | 14 Undo                               | 15 Line A to D, or all | 16 Mute                                              |

- **Not tried on a real E16 yet.** It was built from OXI's protocol and tested against a
  simulated one. If the E16 doesn't answer, its plain scene goes on working as above.
- **Over Bluetooth** the message with the names may be too long for some adapters. The rings
  and knobs still work, and the page shows the names.

On **Chords** the first page has these. Spread, Linger, Shade, Drift and Voices are the
second values of Register, Strum, Color, Pace and Gate.

|                 |                                                                     |                       |           |
| --------------- | ------------------------------------------------------------------- | --------------------- | --------- |
| Hits. Tap: mute | Start. Tap: chords wait for a hit, or are also struck as they start | Span. Tap: back to 16 | Drop      |
| Swing           | Accent                                                              | Gate                  | Strum     |
| Mutate          | Undo: tap or turn left                                              | Push                  | Pace      |
| Color           | Register                                                            |                       | Keep: tap |

Steps of the row are tapped in on the page.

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
page makes no sound itself, and says so when no synth is connected. Set the synth's
track to play chords, and its channel to the tab's, 4 to start with.

Two views show the same loop, and the switch above them changes between them and the tools:

- **Pianos:** three of 25 keys, like a small keyboard: melody, harmony and bass. Each names
  its range, so you can set yours to the same octave.
- **Roll:** the whole loop on a piano roll, with the bass in its own part below. A note
  that stays from one chord to the next is one bar.

In both, tap a chord's name to select and hear it. Drag a note to move that voice, or tap
where it should go. Press and hold a note to pin it, so every tool leaves it alone.

- **Below the chords:** move the selected chord left or right, add a copy after it, delete
  it, or undo any change. **A** and **B**, above, hold two versions of the loop, each with its own
  Undo. B starts as a copy of A.
- **Chord length:** drag the selected chord's right edge, or turn Length. It can be any
  number of 16ths up to 64.
- **Loop length:** the menu beside Record, in bars of 16 steps. Set it to match the box's
  pattern; it never changes by itself. **Fit chords** makes the loop exactly as long as its
  chords, so 7 and 11 steps loop every 18. In bars, the last chord holds to the end, and chords past the
  end are dimmed and aren't played. A loop from a link opens at the whole bars that hold its
  chords.
- **You can change the loop while it plays.** Change a chord's length, the bars or Pace, or
  add, move or delete a chord, and the loop stays on the chord it is on and carries on from
  there. A deleted chord makes way for the next one. When the song starts over, so does the
  loop, and Stop then Start puts it back in step with the song.
- **A and B trade places in time:** the other version carries on from the same step after
  its top, so you compare the same moment. One that is shorter wraps around.
- **Notes that stay,** under Channels: a note shared by two chords keeps ringing, or is struck again.
  Choose the second for sounds that fade while a key is held.

- **Voices,** under Channels: all on one channel, or a channel each, counted up from the first. Drift needs
  a channel each.

- **Mute,** the speaker above the chords, silences the chords. Record still records them.

While the loop plays, the Melodics tab follows its chords, muted or not.

### Pianos

- **On a phone one is open** and the other two are strips. Tap a strip to open it. Choosing
  the bass with a knob opens its piano too. On a laptop all three are open.
- **Harmony** has the four voices and **Bass** the lowest note. **The dots** above every piano mark
  the notes of the project's key, the same distance apart and in the middle of each key. An arrow goes from dot to dot for each voice that moves from the
  chord before. A note outside the key gets a ring while it is used.
- **The numbers on the keys** count from the chord's root, such as 1, ♭3 and 5.
- **Melody** lights what the Melodics tab plays, brighter on a note of the chord. The numbers mark
  the chord's notes, so you can play along.
- **The octave follows the selected chord.** − and + move it until you select another. A note
  past the 25 keys is named beside the range, and always sounds where it was written.
- **While the loop plays,** the pianos show what sounds, except on the Write page.

### Hits

The row of hits says when chords are struck, and the chords under it say what is struck.
They are two separate loops. The marks under the chord names show every strike.

- **With no hits,** each chord is struck once, as it starts.
- **Tap a step** to put a hit there or take it out, or turn **Hits** to spread up to 16 as
  evenly as they fit. The line under the row counts the steps between them, such as 3 3 4 3 3.
  Turning Hits clears what you tapped.
- **Start** moves the whole row later.
- **Span** is how many steps the row has, from 2 to 32. A row of 10 over a loop of 64 lands
  on the chords in a new place each time round, and the page says when they line up again.
- **New chords too** strikes every new chord as it starts, with the hits in between. Off, a new
  chord is heard at the next hit, and the one before rings until then, so a chord can come in
  late or be passed over.
- **Push** changes the chords up to 8 steps early or late against the bar, while the hits
  stay where they are. +2 is an 8th early.
- **Record** goes on until the hits and the chords line up again if that fits in 8 bars, and
  otherwise lasts one loop.

### Doors and other tools

| Tool   | What it does to the selected chord                                                                                          |
| ------ | --------------------------------------------------------------------------------------------------------------------------- |
| Doors  | Moves out of the chord before, from near, sharing two notes, to farthest, sharing none. Tap one to hear the move, then Keep |
| Shade  | The same chord from darker and brighter scales, around its root or in the project's key                                     |
| Color  | The chord types on its root, from bare to clouded, or any root and type                                                     |
| Bass   | Other bass notes under it. Hold puts its bass under every chord                                                             |
| Line   | Walks one voice down or up through the chords after it, or holds it, and finds chords that hold each note                   |
| Bridge | Puts chords between it and another one, each a small step on. They share its time, so the loop keeps its length             |
| Shift  | Moves the whole shape, with the bass or without                                                                             |

They are on the page called **Doors**, beside the pages of knobs, next to the pianos. Doors, Line and Bridge are shown
and heard first, and change the loop only when you tap Keep, below them.

### Knobs

**Write** changes the selected chord. A double tap undoes its last
change, except on the voices and Bass, where it pins the note, on Chord, which it plays, on
Reach, which it puts back, and on Door and Line, which it keeps.

|                              |                            |                                                               |                                                  |
| ---------------------------- | -------------------------- | ------------------------------------------------------------- | ------------------------------------------------ |
| Voice 1, the lowest          | Voice 2                    | Voice 3                                                       | Voice 4                                          |
| Bass                         | Shade                      | Color                                                         | Shift                                            |
| Chord: which is selected     | Door                       | Reach: how far doors go                                       | Register: the lowest voice over the top, or back |
| Line, for the selected voice | Spread: from close to wide | Linger: how long the selected voice stays on the chord before | Length                                           |

**Core** and **More** move the whole loop while it plays, and change what you wrote only when
you tap **Keep**. While the loop plays, or a knob changes its notes, the piano and the roll show
what sounds and can't be edited. With every knob at its start the loop plays as written.

| Knob                    | What it does                                                                  |
| ----------------------- | ----------------------------------------------------------------------------- |
| Hits, Start, Span, Push | Say when chords are struck, under [Hits](#hits)                               |
| Drop                    | Leaves strikes out                                                            |
| Swing, Accent           | Delays every second step, and how much quieter the strikes inside a chord are |
| Gate, Strum             | From short to held, and each voice after the one below                        |
| Mutate                  | Now and then goes through a door for one chord                                |
| Pace                    | Half, normal or double speed                                                  |
| Color, Register         | The same as in Write, for every chord                                         |
| More: Voices            | Four, three or two over the bass                                              |
| More: Linger            | The inner voices arrive late                                                  |
| More: Drift             | Each voice slowly out of tune                                                 |
| More: Shade, Spread     | From dark to bright in the key, and from close to wide                        |

**Keep** writes the chords as they sound now into the loop, and puts Color, Spread, Register,
Shade and Mutate back. It sounds the same, and now you can edit it and turn those knobs
again from there. Undo takes it back, with the knobs.

Drift bends pitch, so it assumes the synth's bend range is two semitones. At half speed a
loop takes twice its bars, and so does Record.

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
