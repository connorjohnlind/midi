# @connorjohnlind/midi

The parts that music apps share. Nothing here plays sound or holds samples: the
engine and components report notes, and your app decides what plays them.

| Import | Holds |
| --- | --- |
| `@connorjohnlind/midi/engine` | Clock, transport, rhythms, melodic lines, keys and chords. Plain TypeScript with no page or React code |
| `@connorjohnlind/midi/midi` | Web MIDI input and output, and the usual delay of a connection |
| `@connorjohnlind/midi/ui` | React components: `Piano`, `Drums`, `Chords`, `Circle`, `Knob`, `StepRow`, `Button`, `Toggle`, `Select`, `Pill`, `Popover`, `ControlBar`, `Panel` |
| `@connorjohnlind/midi/theme.css` | The font, colors and page basics |

```tsx
import "@connorjohnlind/midi/theme.css";
import { Transport } from "@connorjohnlind/midi/engine";
import { Knob } from "@connorjohnlind/midi/ui";
```

## Transport

`transport.add(play)` adds an instrument. `play(step, at, notes)` runs once for each
16th, a little before it is due. It follows a box's clock when one is sending, and
its own tempo otherwise. Notes you start end when they are due, and all of them end on
a stop, a lost clock or a device change.

## Piano and drums

`Piano` and `Drums` are silent until you give them `createPlayer`, a function that
returns what plays them: your own sampler, or a MIDI output. `PianoPlayer` and
`DrumPlayer` are the types to implement. Keep the function the same between renders,
because a new one makes a new player.

```tsx
<Drums pages={pages} createPlayer={createMySampler} />
```

## Publishing

Raise `version` in `package.json` with `npm version <patch|minor|major> -w packages/midi`.
Merging it to `main` publishes that version through `.github/workflows/publish.yaml`,
which npm trusts in place of a token.

The first version sets that trust up, once, from the repo's root with npm 11.15 or later:

```sh
npm login
npm publish -w packages/midi
npm trust github @connorjohnlind/midi --repo connorjohnlind/midi --file publish.yaml --allow-publish
```

## Rules

- `engine` never imports from `ui` or `midi`, or touches the page.
- Colors, spacing and type sizes live in `src/ui/TOKENS.ts`, and match `theme/theme.css`.
- Apps in this repo use the source directly. `npm run build` makes what is published.

## License

[MIT](LICENSE). The Selawik font in `theme/fonts/` has its own license beside it.
