# midi

A MIDI sequencer for the browser, in `apps/drum-pad/`, published at
https://midi.connorlind.com, and the shared packages it is built on:
`packages/midi/` (engine and MIDI) and `packages/ui/` (components and theme). This repo is public: only the sequencer and its
UI components belong here. Recordings, bought sample packs, kit data and personal
details never go in, in files, commit messages, issues or pull requests.

- **The packages make no sound and hold no samples.** The one exception is
  `packages/ui/src/sounds.ts`, optional synthesized players that the app never imports.
  The app has its own 808 and Rhodes in `apps/drum-pad/src/sound/`, for when no box plays.
- **Only samples with an open license go in,** each folder with a `SOURCE.md` that names the
  source and license. `SoundCredits.tsx` shows the credit a license asks for.
- **Merging to `main` publishes the site.** Nothing new goes live, and no demo or
  preview pages are added, without a yes to that specific change.
- **Shared code goes in `packages/`,** never copied between apps. `ui` stands
  alone: it never uses or mentions `midi`, and has its own copy of anything it needs.
  `midi` has no React.
- **Only `ui` is published to npm.** `midi` is private to this repo.
- **A `ui` change decides about cue too.** `connorjohnlind/cue` uses `ui` from npm and
  never updates itself. If cue needs the new version, open its version bump as part
  of the same work; if not, say so in the pull request.

Commit with a GitHub noreply address, never a personal email.

## Skills

**Read `cjl:conventions` before any task.**
