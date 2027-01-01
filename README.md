# midi

A sequencer for the Digitakt II and Digitone II that runs in the browser and
sends MIDI. Open it at https://midi.connorlind.com. Without a box, it plays its own 808 and Rhodes.

| Folder | Holds |
| --- | --- |
| [`apps/drum-pad`](apps/drum-pad/README.md) | The app |
| [`packages/midi`](packages/midi/README.md) | The sequencer engine, and MIDI input and output |
| [`packages/ui`](packages/ui/README.md) | `@connorjohnlind/ui` on npm: the theme and interface components, shared with other apps |
| [`design`](design/README.md) | How each tab works and why |

```sh
npm install
npm run dev
```

`npm run typecheck`, `npm test`, `npm run format:check` and `npm run build` are the
checks CI runs.

## Publishing `ui`

Raise the version with `npm version <patch|minor|major> -w packages/ui`. Merging it to
`main` publishes that version through `.github/workflows/publish.yaml`, which npm trusts
in place of a token.

The first version sets that trust up, once, from the repo's root with npm 11.15 or later:

```sh
npm ci
npm login
npm publish -w packages/ui
npm trust github @connorjohnlind/ui --repo connorjohnlind/midi --file publish.yaml --allow-publish
```
