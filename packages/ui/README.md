# @connorjohnlind/ui

The look and the React components that music apps share. Nothing here plays sound or
holds samples: the components report notes, and your app decides what plays them.

| Kind | Components |
| --- | --- |
| Instruments | `Piano`, `Drums`, `Chords` (a chord chart), `Circle` (the circle of fifths), `StepRow` |
| Controls | `Knob`, `Button`, `Toggle`, `Select`, `Pill` |
| Layout | `ControlBar`, `Panel`, `Popover` |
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

## Rules

- Notes, keys and clocks come from [`@connorjohnlind/midi`](../midi/README.md), which
  never imports from here. Build it first: `npm run build` at the repo's root does.
- Colors, spacing and type sizes live in `src/TOKENS.ts`, and match `theme/theme.css`.
- Publishing works as in [`midi`](../midi/README.md#publishing).

## License

[MIT](LICENSE). The Selawik font in `theme/fonts/` has its own license beside it.
