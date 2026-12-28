# midi

A MIDI sequencer for the browser, in `apps/drum-pad/`, published at
https://midi.connorlind.com, and the shared packages it is built on:
`packages/midi/` (engine, music theory and MIDI) and `packages/ui/` (components and theme). This repo is public: only the sequencer and its
UI components belong here. Recordings, sample packs, kit data and personal
details never go in, in files, commit messages, issues or pull requests.

- **MIDI only.** The app and the packages make no sound and hold no samples.
- **Merging to `main` publishes the site.** Nothing new goes live, and no demo or
  preview pages are added, without a yes to that specific change.
- **Shared code goes in `packages/`,** never copied between apps. `ui` may use `midi`,
  never the reverse, and `midi` has no React.
- **A package change decides about cue too.** `connorjohnlind/cue` uses both packages
  and never updates itself. If cue needs the new version, open its version bump as part
  of the same work; if not, say so in the pull request.

Commit with a GitHub noreply address, never a personal email.

## Skills

**Read `cjl:conventions` before any task.**
