# midi

A sequencer for the Digitakt II and Digitone II that runs in the browser and
sends MIDI. Open it at https://midi.connorlind.com. It makes no sound of its own.

| Folder | Holds |
| --- | --- |
| [`apps/drum-pad`](apps/drum-pad/README.md) | The app |
| [`packages/midi`](packages/midi/README.md) | `@connorjohnlind/midi`: the sequencer engine, music theory, and MIDI input and output |
| [`packages/ui`](packages/ui/README.md) | `@connorjohnlind/ui`: the theme and interface components |
| [`design`](design/README.md) | How each tab works and why |

```sh
npm install
npm run dev
```

`npm run typecheck`, `npm test`, `npm run format:check` and `npm run build` are the
checks CI runs.
