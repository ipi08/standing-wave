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
| The Irwell soundscape | `website/feno-demo/original/Final Irwell Soundscape beyond.wav` (not in git) | stereo WAV, 48 kHz 24-bit, 20 min 21 s | 350 MB |
| FENO's demo page | `website/feno-demo/original/index.html` | one HTML file, mocked data and model; reviewed in `../feno-demo/review.md` | 27 KB |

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

## Assets and loading

The site will carry far more than FENO's demo loads today. The full table
is in [`../feno-demo/review.md`](../feno-demo/review.md) (section 3). In
short:

- The soundscape (350 MB WAV) ships as a ~20 MB web encoding and streams
  with `<audio>`. Web Audio can still process it; decoding it whole
  (~470 MB) is not an option.
- Battery data and model outputs ship as small typed excerpts (~0.3-1 MB
  per 20 min), made by a build script from the raw files.
- If the models run in the page, add RapidLib (1.9 MB) and the lessons
  (650 KB).
- Large media lives outside git; file names are hashed for caching. Load
  in order: page and screens, data, then audio and model on demand.

## Where RapidLib fits

The models' outputs can reach the page by replaying the session log (A),
by running the instrument's real pipeline and models in the browser (B), or
by replaying and running only when the visitor disturbs a battery (C).
Only B and C let a visitor's input reach the models. Most of the pipeline
is already plain TypeScript with no Node imports; only RapidLibEngine's
file I/O and the CSV file read need splitting out. The comparison, and
what to check before choosing, is in the review (section 4).

## Code structure

Suggested in the review (section 5):

- Vite + TypeScript in the root package (no workspace).
- ES modules, one job each, talking through typed events.
- One data clock.
- The instrument's `Frame`/`SignalSource` types.
- A data build script.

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
- A, B or C for the model outputs (above): decide after a spike of
  RapidLib in a browser worker with the real lessons.
- Can `RapidLib.js` (2017 Emscripten build) be bundled by Vite, or must
  it load as a plain script?
- Static (data baked at build time) or does it ever read live data from
  the Pi?
- Where the site and its reduced data are hosted.
- What FENO's demo commits us to (see
  [`../feno-demo/review.md`](../feno-demo/review.md)).

For FENO (creative decisions the code depends on):

- Which runs/days does it show: one performance, a selection, all of them?
- How the Irwell soundscape joins the page: under the data-driven sound,
  as the page's timeline, processed by the data, or as stems (if they
  exist). The code supports any of these with streaming; stems would
  change the asset budget.
- Does the site show board 005 (12 channels), or the four screens drawn
  (8 channels)?
- Should a visitor's interaction change what the models do (needs B or C),
  or only the page's own sound (A is enough)?
