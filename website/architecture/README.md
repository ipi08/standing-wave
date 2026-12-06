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
| The Irwell soundscape | `website/feno-demo/original/Final Irwell Soundscape beyond.wav` (not in git) | stereo WAV, 48 kHz 24-bit, 20 min 21 s; a composed arc (quiet 0-12:30, build to 14:00, loud to 19:30, ending) | 350 MB |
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

## The soundscape

The Irwell soundscape isn't in FENO's demo yet. It is a 20-minute
composition with a clear arc, not a texture, so how it joins the data
shapes the whole page. Ways to join them, from simplest:

1. **Bed.** It loops under the demo's synth. Simple, but it is very quiet
   for its first 12 minutes and its ending jumps back to silence. It fights
   the arc.
2. **Timeline.** The soundscape is the page's clock: 20 minutes of real
   battery data and session log are chosen to replay in step with it, with
   a progress position. The data animates the screens. The synth is
   reduced to spike accents (or dropped). It plays like a performance and
   needs one data excerpt.
3. **Shaped by the data.** It streams through Web Audio filters and gains
   that the logged choir values and spikes move. The crawler opens a
   screen's band or brings it forward (as the demo does with its synth).
   This is the SuperCollider stand-in's idea (field recordings driven by
   the choir) carried to the web. It builds on 2.
4. **Stems.** If the soundscape exists as stems (layers), each screen or
   battery could carry one, faded by its data and the crawler. Only
   possible if FENO has the stems.

Whatever the choice: ship a web encoding (Opus/AAC, ~20 MB at 128 kb/s),
stream it with `<audio>`, and never decode the whole file in the browser
(~470 MB).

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
- Which sound leads: the Irwell soundscape, a synth driven by the data
  (as in FENO's demo), recorded audio of the Max patch, or a mix? See "The
  soundscape".
- Was the soundscape what visitors heard at Hothouse (Beyond), and is it
  tied to the river Irwell beside the venue? Does FENO have it as stems?
- Does the site show board 005 (12 channels), or only the four screens
  FENO drew (8 channels)?
- Which runs/days does it show: one performance, a selection, all of them?
- Static (data baked at build time) or does it ever read live data from
  the Pi?
- Where the site and its reduced data are hosted.
- How the site's tooling sits beside the flat TypeScript package.
- What FENO's demo commits us to (see
  [`../feno-demo/review.md`](../feno-demo/review.md)).
