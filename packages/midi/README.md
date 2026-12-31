# packages/midi

What the sequencer runs on: a clock and transport, rhythms, melodic lines, keys and
chords, Web MIDI input and output, and 16-knob controllers. It has no React, plays no
sound and holds no samples. It is private to this repo and not published.

```ts
import { openMidi, Transport } from "@connorjohnlind/midi";
```

## Transport

`transport.add(play)` adds an instrument. `play(step, at, notes)` runs once for each
16th, a little before it is due. It follows a box's clock when one is sending, and
its own tempo otherwise. Notes you start end when they are due, and all of them end on
a stop, a lost clock or a device change.

## Controllers

- `createController` maps the CCs of any 16-knob controller to values.
- `createSurface` holds the pages, gestures and mutes of a controller that shows what its knobs
  do, and `createE16` puts one on an OXI E16 in Remote Mode. `rangeKnob` and `stepKnob` describe
  a knob.

## Rules

- `src/engine` never imports from `src/midi`, or touches the page.
