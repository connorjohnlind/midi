# @connorjohnlind/ui

The look and the React components that music apps share. Nothing here plays sound or
holds samples: the components report notes, and your app decides what plays them.

| Kind | Components |
| --- | --- |
| Instruments | `Piano`, `Drums`, `Chords` (a chord chart), `Circle` (the circle of fifths), `StepRow` |
| Controls | `Knob`, `Button`, `Toggle`, `Select`, `Pill` |
| Layout | `ControlBar`, `Panel`, `Popover` |
| Music | `noteToMidi`, `chordSide` and other helpers for note names, keys and chord degrees |
| Look | `TOKENS`, and `theme.css` for the font, colors and page basics |

```tsx
import "@connorjohnlind/ui/theme.css";
import { Knob } from "@connorjohnlind/ui";
```

## Piano and drums

`Piano` and `Drums` are silent until you give them `createPlayer`, a function that
returns what plays them: your own sampler, or a MIDI output. `PianoPlayer` and
`DrumPlayer` are the types to implement. Keep the function the same between renders,
because a new one makes a new player.

```tsx
<Drums pages={pages} createPlayer={createMySampler} />
```

## Without a build step

`@connorjohnlind/ui/browser` is one file with React and everything else inside, for a
page that loads it from a CDN. `mount` draws a component and returns a function that
draws it again with new props.

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@connorjohnlind/ui@0.2.0/theme/theme.css" />
<div id="piano"></div>
<script type="module">
  import { mount, Piano } from "https://cdn.jsdelivr.net/npm/@connorjohnlind/ui@0.2.0/dist/browser.js";
  const update = mount(document.getElementById("piano"), Piano, { octaves: 2 });
</script>
```

An app that already has React imports from `@connorjohnlind/ui` instead.

## Rules

- It stands alone: it never imports from outside this folder, except React and icons.
- Colors, spacing and type sizes live in `src/TOKENS.ts`, and match `theme/theme.css`.

## License

[MIT](LICENSE). The Selawik font in `theme/fonts/` has its own license beside it.
