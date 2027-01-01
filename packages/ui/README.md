# @connorjohnlind/ui

The look and the React components that music apps share. The components make no
sound: they report notes, and your app decides what plays them. Nothing here holds samples.

| Kind | Components |
| --- | --- |
| Instruments | `Piano`, `Drums`, `Chords` (a chord chart), `ChordCell` and `ChordRow` (chord names in a row), `Circle` (the circle of fifths), `StepRow` |
| Controls | `Knob`, `Button`, `Toggle`, `Select`, `Pill` |
| Layout | `ControlBar`, `Panel`, `Popover` |
| Music | `noteToMidi`, `chordSide` and other helpers for note names, keys and chord degrees |
| Look | `TOKENS`, and `theme.css` for the font, colors and page basics |

```tsx
import "@connorjohnlind/ui/theme.css";
import { Knob } from "@connorjohnlind/ui";
```

A `Knob` is a solid cap with a mark, in a ring of lights, and `centerLabel` is printed on the cap.

`ChordRow` shows chords, or notes with the chords over them, each in a `ChordCell`: give it a `name`, a
`detail` and a `share` of the width. `splitChordName("A♭maj7/C")` makes the two lines of a chord.
`ChordRowPlayhead` goes inside it, and lines what sounds. `Chords` draws a whole song with the same
cells, in rows of bars.

```tsx
<ChordRow
  ariaLabel="Chords"
  items={chords.map(({ name, beats }) => ({ ...splitChordName(name), share: beats }))}
  selected={open}
  onSelect={setOpen}
/>
```

## Piano and drums

`Piano` and `Drums` are silent until you give them `createPlayer`, a function that
returns what plays them: your own sampler, a MIDI output, or the synthesized players below. `PianoPlayer` and
`DrumPlayer` are the types to implement. Keep the function the same between renders,
because a new one makes a new player. A `DrumPlayer` with `getStartTime` keeps the steps in time with
what is heard, even after the sound is held up.

`onPlay` is called on every press that is about to make sound, with a function that stops
it. Use it to stop one instrument when another starts.

```tsx
<Drums pages={pages} createPlayer={createMySampler} />
```

## Synthesized sound

`@connorjohnlind/ui/sounds` has a drum machine and an electric piano made from
oscillators and noise, for a page with no sampler of its own. It is the only file that
makes sound, and nothing else imports it.

```tsx
import { createDrumPlayer, createPianoPlayer } from "@connorjohnlind/ui/sounds";

<Drums pages={pages} createPlayer={createDrumPlayer} />
```

`createSong({ bpm, chords, onChord })` makes a pair of players that sound together:
playing the drums also loops the chords, on the same clock. Give its `createDrumPlayer`
to `Drums` and its `createPianoPlayer` to `Piano`. `onChord` gets the index of each chord
as it starts, and null when the song stops: pass it on as `activeChordSelection`. Use the
drum page's `bpm`. A chord lasts a bar, or its `length` in 16ths.

## Without a build step

`@connorjohnlind/ui/browser` is one file with React and everything else inside, for a
page that loads it from a CDN. `mount` draws a component and returns a function that
draws it again with new props.

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@connorjohnlind/ui@0.6.0/theme/theme.css" />
<div id="piano"></div>
<script type="module">
  import { mount, Piano } from "https://cdn.jsdelivr.net/npm/@connorjohnlind/ui@0.6.0/dist/browser.js";
  const update = mount(document.getElementById("piano"), Piano, { octaves: 2 });
</script>
```

For sound, import the players from `dist/sounds.js` at the same address.

An app that already has React imports from `@connorjohnlind/ui` instead.

## Rules

- Only `src/sounds.ts` makes sound. Keep it out of `index.ts` and `browser.ts`.
- It stands alone: it never imports from outside this folder, except React and icons.
- Colors, spacing and type sizes live in `src/TOKENS.ts`, and match `theme/theme.css`.

## License

[MIT](LICENSE). The Selawik font in `theme/fonts/` has its own license beside it.
