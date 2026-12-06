# Website architecture (living document)

**Status: exploring. No approach chosen.** This document is kept true as we
go: when something is decided, move it from "Open questions" to "Decisions",
with the date and why. Remove what no longer holds; git keeps the history.

## What the site is for

A single page that lets people experience the installation's performance
after the fact, built from the data it captured. (Refine: who the audience
is, what they should come away with, whether it plays sound.)

## What we have to build from

| Data | Where | Shape | Size today |
| --- | --- | --- | --- |
| Battery recordings | `data/recordings/<start time>.csv` (not in git) | `# ch1=/sw/001a ...` comment, then `t_ms`, mV per channel, `act_chK`, `spike_chK`, `stand_ins`; ~5 readings a second per channel | ~35 files, ~300 MB |
| Session logs (the ML output) | `data/sessions/<start time>.jsonl` (not in git) | first line names every value; then one line per send tick (`timestamp`, `simulatedTimeMs`, `measurements`, `outputs`) and one per note sent (`address`, `values`: 7 numbers) | ~1.2 GB (zipped days) |
| MIDI renderings | `npm run to-midi` from a session log | a track per battery and layer | small |
| Example recording | `data/examples/battery-example.csv` (committed) | as above, 15 min simulated | small |

The formats are described in full in the repo's `README.md` and `CLAUDE.md`.

Things to keep in mind about the data:

- Recordings before 22 Nov 2026 ~03:00 hold the boards' placeholder signal,
  not batteries.
- The Pi has no clock battery: after a power cut, file names and timestamps
  can jump.
- Gaps: not every run was recorded; some channels were stand-ins
  (`stand_ins` column).
- The raw files are far too big to ship to a browser as they are; any
  approach needs a step that reduces them (see Approaches).

## Constraints

- Single page.
- Local-first in the instrument (`src/`); the site may be hosted, but the
  instrument must never depend on it.
- The repo is one flat TypeScript package (see `CLAUDE.md`). If the site
  needs its own tooling, decide how it lives beside that (open question).
- Raw data stays out of git; whatever the site ships (reduced data, audio)
  needs its own decision on where it lives.

## Approaches

Each approach has its own file in [`approaches/`](approaches/README.md),
which also holds the comparison table and a template for adding one.

## MVP

What the MVP is, and its versions, live in [`mvp/`](mvp/README.md).

## Decisions

| Date | Decision | Why |
| --- | --- | --- |
| 2026-12-06 | The site's work lives in `website/` in this repo for now | Keep all the knowledge in one place while it is a demo |

## Open questions

- Audience and purpose: archive, artwork in its own right, documentation
  for funders/galleries?
- Does the page play sound? If so, recorded audio of the real patch, or
  re-synthesised in the browser from the data?
- Which runs/days does it show: one performance, a selection, all of them?
- Static (data baked at build time) or does it ever read live data from
  the Pi?
- Where the site and its reduced data are hosted.
- How the site's tooling sits beside the flat TypeScript package.
- What the lead artist's demo commits us to (see
  [`../lead-artist-demo/review.md`](../lead-artist-demo/review.md)).
