# @connorjohnlind/midi

What music apps share under the surface: a clock and transport, rhythms, melodic
lines, keys, chords and note names, Web MIDI input and output, and 16-knob
controllers. It has no React, plays no sound and holds no samples. The components are
in [`@connorjohnlind/ui`](../ui/README.md).

```ts
import { openMidi, Transport } from "@connorjohnlind/midi";
```

## Transport

`transport.add(play)` adds an instrument. `play(step, at, notes)` runs once for each
16th, a little before it is due. It follows a box's clock when one is sending, and
its own tempo otherwise. Notes you start end when they are due, and all of them end on
a stop, a lost clock or a device change.

## Publishing

Raise `version` with `npm version <patch|minor|major> -w packages/<midi or ui>`. Merging
it to `main` publishes that version through `.github/workflows/publish.yaml`, which npm
trusts in place of a token. When `ui` needs something new from `midi`, raise both, and
the `midi` version in `ui`'s dependencies.

The first versions set that trust up, once, from the repo's root with npm 11.15 or later:

```sh
npm ci
npm login
npm publish -w packages/midi
npm publish -w packages/ui
npm trust github @connorjohnlind/midi --repo connorjohnlind/midi --file publish.yaml --allow-publish
npm trust github @connorjohnlind/ui --repo connorjohnlind/midi --file publish.yaml --allow-publish
```

## Rules

- `src/engine` never imports from `src/midi`, or touches the page.
- Apps in this repo use the source directly. `npm run build` makes what is published.

## License

[MIT](LICENSE)
