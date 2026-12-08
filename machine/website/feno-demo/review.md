# Code review of FENO's demo

**Reviewed version:** `original/index.html` as first committed (2026-12-06).

**Scope:** the code's architecture: how it is structured, what it does in
the browser, how it will carry its assets, and where RapidLib fits. The
design and the sound are FENO's to decide, so they are not reviewed here.
Where code depends on a creative choice, it is listed as a question for
FENO in `../architecture/README.md`.

## Summary

The demo is a working sketch in one 27 KB HTML file: inline CSS, one
global script, no build step. It proves the screens can be drawn in a
browser at frame rate. As the base for the real site it falls short in
three ways:

1. **One file, one global scope.** Seven concerns share globals and call
   each other directly, so it can't be tested, split between people, or
   share code with the instrument.
2. **The data and the model are stand-ins with their own shapes.** Neither
   matches what the installation recorded or what RapidLib produces.
3. **No asset or loading strategy.** Today it loads nothing but fonts. The
   real site will carry audio, photos, data and models, all of which need
   loading, caching and a budget.

The suggestions at the end use what this repo already has: most of the
instrument's pipeline is plain TypeScript with no Node imports, so the
site could run the real measurements and the real models.

## 1. Structure: is a single HTML file the right home?

Not past the demo. What sits in the one `<script>` today:

| Concern | Code | Depends on (directly, via globals) |
| --- | --- | --- |
| Data | `makeRow`, `bat`, `R` | none |
| Model stand-in | `runML`, `Wm`, `ml`, `mlHist` | the data row's field names |
| Screen rendering | `class Screen` (~150 lines) | `R` (random), `window.ping` (audio) |
| Audio | `startAudio`, `updateAudio`, `chans` | `screens[i].cur/.act/.on`, `ml` |
| Crawler input | `crawlerFrame`, `snap`, `cr` | `screens[i].cv`, `.pts`; sets `screens[i].on` |
| ML strip | `drawML` | `ml`, `mlHist` |
| Panels and content | `PAGES`, `open` | HTML strings inside the JS |
| Loop | `frame` | all of the above |

Problems that follow from this:

- **Hidden coupling.**
  - The renderer triggers sound (`Screen.spike` calls `window.ping`).
  - The input sets render state (the crawler writes `screens[i].on`).
  - Audio reads render state (`s.cur`, `s.on`).

  Nothing can be replaced alone. For example, swapping the synth for
  another sound engine means touching `Screen`.
- **One random generator `R` is shared** by data, model weights, render
  noise and particles. Changing how often the renderer draws changes the
  data, so a replay can never be repeated exactly.
- **No types and no interfaces.** Data rows are stringly keyed
  (`row[n+"_mv"]`), and a typo is a silent `NaN`.
- **Not reviewable or diffable.** The code is minified-style (many
  statements per line, single-letter names), full of magic numbers
  (`PL=8, PR=136, ACC_X=144`, ...), and content lives in JS strings. Two
  people can't work on it without conflicts.
- **No tests.** Nothing in it can be imported by a test.
- **Can't share code with the instrument.** The instrument already defines
  `Frame`, `SignalSource`, a CSV reader, the measurements and the model
  runner. The demo reimplements simpler, different versions of each.

## 2. Client and DOM behaviour

What the page does in the browser, and what is missing:

- **Rendering loop.** A fixed 100 ms data step is driven from
  `requestAnimationFrame`, and catch-up is capped at 500 ms. This is
  reasonable, but data time, wall time and frame time are mixed:
  - The 15-minute memory (`drawAcc`) uses `performance.now()`.
  - Its activity is summed once per drawn frame, so it depends on the
    frame rate.
  - Replay at another speed, a hidden tab or a slow device all make it
    wrong.

  There should be one clock that everything reads.
- **Layout reads every frame.**
  - `crawlerFrame` calls `getBoundingClientRect` on 2 screens, then on all
    4 again.
  - `snap` calls it again for each leg step.
  - `drawML` rewrites `innerHTML` 60 times a second.

  Mixing DOM reads and writes in the loop risks layout thrash. Cache the
  rects on `resize`/`ResizeObserver`, and update text only when the value
  changes.
- **Canvas sizing.** The crawler canvas scales with `devicePixelRatio`;
  the ML strip (fixed 800×46) and the screens don't. The screens are
  pixelated on purpose, but the strip will blur on high-DPI screens.
- **Fonts on canvas.** Canvas text uses Silkscreen, loaded from Google
  Fonts, but nothing waits for it (`document.fonts.load`). The first frames
  draw in the fallback font. The fonts are also a third-party request
  (privacy, and the page breaks offline). Self-host them.
- **Page visibility.** There is no `visibilitychange` handling. When the
  tab is hidden, rAF stops (the data freezes) but the oscillators keep
  sounding.
- **Audio lifecycle.** The button reads the state after a 60 ms
  `setTimeout`, not the `resume()`/`suspend()` promises. Nothing handles
  errors if `AudioContext` fails or is interrupted (iOS). `updateAudio`
  schedules about 20 parameter changes every frame, even when nothing has
  changed.
- **Panels.**
  - Built from HTML strings with `innerHTML`.
  - No focus management: focus doesn't move into the panel or come back
    out.
  - No URL state, so the About page can't be linked and Back doesn't close
    the panel.
  - `aria-pressed` is kept in step by hand across buttons.
- **Input.**
  - `cursor:none` on every element hides the real pointer, and the
    crawler lags behind it.
  - Only pointer events drive interaction; there is no keyboard path.
  - `prefers-reduced-motion` only stops the idle wander.
- **Globals.** `open` hides `window.open`, `ping` is attached to `window`,
  and everything else is top-level `const`/`let`.
- **Head.** `<title>`, the viewport `<meta>`, the font `<link>` and
  `<style>` are in `<body>`, and `<head>` is empty. There is no
  description, social preview tags or no-JS fallback.

## 3. Assets: what the real site will carry

Today the page loads only fonts and draws everything else. The real site's
likely assets:

| Asset | Source | Raw | For the web | Notes |
| --- | --- | --- | --- | --- |
| Soundscape | WAV, 20 min | 350 MB | Opus/AAC ~20 MB | stream it with `<audio>` (+ `MediaElementAudioSourceNode` to process it); never decode the whole file (~470 MB in memory) |
| Battery data excerpt | `data/recordings/*.csv` | ~300 MB total | 12 ch × 5/s × 20 min as Float32 ≈ 290 KB | made by a build script, never fetched raw |
| Model outputs (if replayed) | `data/sessions/*.jsonl` | ~1.2 GB | 20 min at 20 ticks/s ≈ 190 numbers/tick; at 5/s and one byte each (they are 0-127 on the wire anyway) ≈ 1 MB | |
| Lessons (if the models run in the page) | `data/training/lessons/*.json` | 650 KB (1,372 lessons) | ~100 KB gzipped | |
| RapidLib | `node_modules/rapidlib/RapidLib.js` | 1.9 MB asm.js | ~400 KB gzipped? | 2017 Emscripten build; see section 4 |
| Photos | to come | - | responsive, sized images | the demo dithers placeholders at runtime; do real dithering at build time |
| Fonts | Google Fonts | - | self-hosted woff2 | |

What this asks of the architecture:

- **A build step** that turns raw data into small typed files, and hashes
  file names for caching.
- **A loading order.** Page and screens first; data excerpt next; audio and
  model only after the Sound click or when needed. Show progress for
  anything large.
- **Large media outside git.** WAV and encoded audio go to object
  storage/CDN (or Git LFS). The build script records which source file
  each asset came from.
- **A size budget,** checked in CI eventually.

## 4. Where RapidLib fits

FENO's `runML` is a placeholder: random weights, 16 inputs (8 mV + 8
activity), 4 outputs, "one per screen". The real models differ in shape
and are already built:

| | Demo | Installation |
| --- | --- | --- |
| Inputs | raw mV + board activity | measurements over 30 s-30 min (`ChannelMeasurer`), vs the other batteries, spikes, what was just played |
| Models | one, 4 outputs | battery model (19 inputs -> 14 outputs, run per battery), choir model (16 -> 6), two delta models |
| What the outputs drive | filter and pitch of a synth | the composer (`composition.ts`) and note urges (`notes.ts`), which make notes |

So the open question is not "how do we add RapidLib" but **where the
model's outputs come from on the site**. Three options:

| | A. Replay the log | B. Run the real pipeline in the page | C. Replay, plus run for interaction |
| --- | --- | --- | --- |
| What it is | read the outputs the installation sent (session log) | feed recorded battery data through the same `ChannelMeasurer` + RapidLib models, in the browser | play A by default; when the visitor disturbs a screen, run B for that battery on the disturbed signal |
| Faithful to the performance | exactly | close: same data, same lessons, same code; differs only if the code has changed since | exactly until disturbed |
| Interaction | none possible: the crawler can only change the page's own sound | the visitor's input can become model input (e.g. a disturbance added to a battery's signal), so the models respond | yes |
| Cost | ~1 MB data, no ML in the page | RapidLib (1.9 MB) + lessons; training on load (seconds) | both |
| Risk | low | RapidLib's 2017 build in a bundler; training time on phones | highest |

Why B is within reach: apart from two files, the pipeline has no Node
imports.

- `measurements/*`, `delta.ts`, `composition.ts`, `notes.ts`,
  `played-notes.ts` and `rapidlib-models.ts` import only each other.
- `engines/rapidlib.ts` uses `node:fs` only to save and load lessons.
- `signal/csv.ts` uses `node:fs` only to read the file.

Splitting the file I/O from those two files (see 5) would let the browser
import the same code the installation runs. The site's numbers would then
come from the code that made the performance, not from a reimplementation.

RapidLib in the browser, to check before choosing B:

- `RapidLib.js` is a 2017 Emscripten script that sets `Module` and
  `RapidLib` globals. Whether Vite bundles it as is, or it must be loaded as
  a plain script, needs a spike.
- It retrains on load. With 1,372 lessons that takes about a second or two
  in Node; on a phone it may be several. Train in a Web Worker so the
  screens keep drawing, or cache the trained state if RapidLib can export
  it (the instrument saves lessons on purpose, but a site could also cache
  a model).
- The models output composer controls, not sound. B (and C) also need the
  composer to make notes, and something in the browser to play them: the
  demo's Web Audio synth, or the Max patch exported with RNBO's Web Audio
  target (if available for this patch).

## 5. Suggested refactor

Toward a site that can share the instrument's code, in steps that each
leave a working page:

1. **Tooling.**
   - Add Vite as a dev dependency of the root package, plus a
     `tsconfig.web.json` (DOM lib) for `website/demo/`. That is one
     package, as `CLAUDE.md` asks, and Vite is already the plan for the
     trainer page.
   - Move FENO's file into `website/demo/` as the starting point; keep
     `original/` untouched.
2. **Split by concern into ES modules,** one job each (like the instrument's
   rule):

   ```
   website/demo/src/
     main.ts          wires the parts in commented steps, like run-rapidlib.ts
     clock.ts         the one data clock (play, pause, speed, seek)
     data/            loads the built excerpt; exposes a SignalSource of Frames
     model/           OutputSource interface: log replay (A) or in-page pipeline (B)
     screens/         Screen renderer: draws a state, owns no audio or input
     audio/           sound engine: soundscape stream, synth or notes, from state + events
     input/           crawler: pointer/keyboard -> "screen i disturbed" events
     ui/              panels, nav, content from HTML/Markdown, not JS strings
   ```

   Parts talk through small typed events (`spike`, `disturb`, `tick`)
   or one state object per tick, never by reaching into each other. The
   renderer stops calling `ping`, and the crawler stops writing
   `screen.on`.
3. **Use the instrument's types.** Import `Frame` and `SignalSource` from
   `src/signal/types.ts`. The demo's `makeRow` becomes a `SignalSource`
   (the instrument's `BatterySimulator` may already do the job), and the
   real excerpt is another one.
4. **A data build script** (`npm run site:data`, Node, in `src/` or
   `website/scripts/`):
   - reads a chosen stretch of a recording and session log with the
     existing readers;
   - writes typed binary/JSON excerpts and encodes the audio;
   - records what it used (file, from, to) in a manifest.
5. **Make the engine portable.**
   - Split `RapidLibEngine`'s `save`/`load` (fs) from building and running
     a model from a lessons object.
   - Likewise split `CsvReplay` into "parse text" and "read file".
   - Both are refactors that shrink the Node-specific surface.
   - Then spike RapidLib in a Worker with the real lessons.
6. **Decide A, B or C** (section 4) from the spike's numbers. Record it in
   the architecture's Decisions.
7. **Then the DOM fixes** in section 2 (one clock, cached rects, focus,
   visibility, fonts, head), each small once the code is modular.

The instrument's coding rules apply on the site too: requirement tests for
the clock, the data loader and the output source. The rendering is judged
by eye.
