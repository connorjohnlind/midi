# midi

Drums and evolving melodic lines, sent as MIDI from Chrome or Brave on an Android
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
  4. If the page says a pad was sent but the box is silent, check in CME's
     HxMIDI Tools that Bluetooth is routed to the box's port.

Without a box sending a clock, the app keeps its own tempo, set beside the bar count.

## Pads

On the Drums tab, choose Pads. Pick the channel and what the pads play under them.

| Pads play           | Notes sent | On the Digitakt II               |
| ------------------- | ---------- | -------------------------------- |
| Tracks 1–16         | 0–15       | Each pad triggers its own track  |
| Notes from middle C | 60–75      | Pads play one sound up the scale |

Notes end when a finger lifts, the page is hidden or the device changes.

## Drums

Tap Start, then press play on the box. The pattern follows
the box's tempo, start, stop, continue and song position, and keeps playing while
other tabs are open. If the box was already playing when the page opened, stop
it and press play again so the page knows where the bar starts.

Each of the four lines spreads a number of hits as evenly as possible over its
steps, so "5 in 16, shifted 2" is a Euclidean rhythm moved two steps later. Each
line plays a pad, through the same channel and note settings as the pads.
New pattern picks new hit counts and shifts.

| Knob      | From 0 to 100                                                    |
| --------- | ---------------------------------------------------------------- |
| Density   | One hit per line, through the pattern's own count at 50, to busy |
| Shift     | Moves lines 2–4 later by different amounts; line 1 stays put     |
| Polymeter | Shortens lines 2–4 to 15, 13 and 11 steps, so they drift apart   |
| Drop      | Skips more hits at random, line 1 least                          |
| Swing     | Delays every second step, from straight to a triplet feel        |
| Accent    | Every hit equal, to strong beats and quiet off-beats             |

Drag a knob up or down; double-tap returns it to its starting value.

## Melodics

Two lines, A and B, each with its own row of notes, 16 knobs, channel and mute. Short
loops of different lengths read the same few notes, so the line keeps changing without
new notes. Every knob is explained in [`design/melodics.md`](../../design/melodics.md).

- **New row** picks new notes, and **Back** returns to any of the last 16 rows.
- **Drag a note** to change its pitch, and tap it to pin it, so Mutate leaves it alone.
- **Link B to A** makes B read A's notes through its own rhythm.
- **On the Digitone II,** slides need the track's play mode on MONO or MONO LEG. and
  portamento on LEGATO ONLY.

## Play it from a knob controller

A controller with 16 knobs, such as the OXI E16, can turn the page's knobs. It is
optional. Once one is connected, **Knob controller** at the bottom of the page picks it.

| Channel | Knobs |
| --- | --- |
| 1 | Drums: 1 to 6 |
| 2 | Melodics line A: 1 to 16, in the page's order |
| 3 | Melodics line B: 1 to 16 |

- **CC 102 to 117** are knobs 1 to 16. **Learn turns** takes any others: turn each knob
  in order.
- **Knobs send** says how: positions, or steps up and down. With positions, the page
  sends its values back so the controller can follow. If it can't, a knob takes over once
  it reaches the page's value, so nothing jumps.
- **Learn presses** sets up pressing the knobs: press each one in order. A press resets
  its knob. Pressing Mutate locks the row, and pressing it again lets it move.
- **The controller's clock is ignored,** so the page keeps following the box.

## Timing

Notes are sent early to make up for the connection's delay, so a **Timing trim** of 0
lands on the grid. The correction is 22 ms, measured on a Digitakt II through a WIDI
Core, or nothing for a box plugged straight in. If recorded hits show micro timing on
your setup, trim them earlier or later; the trim is remembered for that device.

The very first step after pressing play is always late by the delay, because the
phone only hears about the start once it has happened. To record without it, let the
pattern play through once, then start live recording while it is playing.

## Write chords

The Chords tab builds a loop of one to eight chords and plays it on your synth. The
page makes no sound itself, and says so when no synth is connected. Set the synth's
track to play chords, and its channel to the tab's, 4 to start with.

- **Strands:** each colored line is one voice, with the bass below. Tap a chord to
  hear it between its neighbors. Drag a note to move it, or press and hold to pin it.
- **Doors:** the moves out of the chord before, from near, sharing two notes, to
  farthest, sharing none. Tap one to hear it in place, then Keep, or tap it again to
  go back. Pinned notes stay.
- **Chord:** picks any root and type, and sets the length.
- **Notes that stay:** a note shared by two chords keeps ringing, or is struck again.
  Choose the second for sounds that fade while a key is held.

While the loop plays, the Melodics tab follows its chords.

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
- `src/tabs/` holds one folder for each tab. They share the box, clock, swing and
  harmony in `src/services.ts`, and take the rest from
  [`packages/midi`](../../packages/midi/README.md) and [`packages/ui`](../../packages/ui/README.md).
- Merging a change to `main` publishes it to https://midi.connorlind.com
  (`.github/workflows/deploy.yaml`).
