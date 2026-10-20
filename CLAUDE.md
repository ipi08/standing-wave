# CLAUDE.md — Moss Sound Sculpture (prototype)

> Read automatically by Claude Code at startup. This is a single flat
> TypeScript project, not a monorepo — we are deciding between two learning
> engines and expect to delete the loser once that decision is made, so
> there is no package boundary to maintain in the meantime.

## What this is

An interactive sound sculpture. Electrodes in a living moss cushion pick up
its electrical activity. A learning engine maps features of that signal onto
parameters that morph field recordings. The sound is generated live and
indefinitely from the signal; there is no fixed track.

We are building two proofs of concept that differ ONLY in the learning
engine:

- Wekinator — external desktop app, reached over OSC
- RapidLib — npm library, called in-process from Node

Everything else (signal, features, OSC plumbing, logging) is shared code and
must stay engine-agnostic: it must not import or reference either engine.

## The signal we are modelling (do not assume fast data)

From Adamatzky's 178 h recording of the moss Brachythecium rutabulum (Royal
Society Open Science, 2026; 2024 bioRxiv preprint), needle electrodes 1–2 cm
apart, 8 differential channels, 1 sample/s:

| Layer                | Amplitude       | Timescale                                                          |
| -------------------- | --------------- | ------------------------------------------------------------------ |
| Fast spikes          | ~0.4 mV         | reported ~1.2 Hz (uncertain: above the 0.5 Hz limit of 1 sample/s) |
| Medium oscillations  | ~0.25 mV        | ~1 h each, period ~80 min                                          |
| Spike trains         | small           | 5–7 spikes, each 0.6–0.8 h                                         |
| Slow waves           | dominant        | ~4.2 h each                                                        |
| Large depolarisation | +30 mV / −31 mV | 6.2 h rise, 1.3 h fall, 2.8 h refractory, ~every 18 h              |
| Baseline drift       | unknown         | days (may be electrode/hydration artefact)                         |

Signals propagate between electrodes with delay: ~0.2 mm/s (fast),
~0.02 mm/s (intermediate), <0.005 mm/s (slow).

Consequence: second to second the raw signal is nearly static. Never design
for mouse-speed gestures. All usable dynamics for the learning engine and for
the audio come from FEATURES of the signal (see below), not the raw mV
values, and from time compression in the simulator and replay sources.

Open question, not yet answered: whether 8 separately-potted samples produce
signal that is distinguishable pot-to-pot, or closer to the same pattern plus
noise. The literature only covers one cushion with 8 electrode channels on
it, not 8 separate plants. Treat multi-pot differentiation as something to
verify with a real recording, not something to assume works.

## Architecture

```
SignalSource (simulator | csv replay | later real ADC)
   -> extractFeatures() (6 normalised features, 10-20 Hz)
      -> MappingEngine (Wekinator via OSC | RapidLib in-process)
         -> OSC /moss/params (6 floats, 0-1) -> SuperCollider on 127.0.0.1:57120
   -> SessionLogger (JSON Lines: timestamp, features[], outputs[])
```

## File layout (flat, no packages)

```
src/
  signal/          SignalSource interface, Simulator, CsvReplay (index.ts)
  features.ts       extractFeatures() and the 6-feature definitions
  osc.ts            OSC send/receive helpers (node-osc)
  logger.ts         SessionLogger (JSON Lines writer)
  constants.ts      N_FEATURES, N_OUTPUTS, ports, shared config
  engines/
    types.ts        MappingEngine interface, shared by both engines
    wekinator.ts     Wekinator glue: sends features out over OSC,
                     receives predictions back over OSC
    rapidlib.ts      RapidLib glue: in-process train/run, calls the
                     rapidlib package directly, no OSC round trip
  run-wekinator.ts   entry script: signal -> features -> wekinator.ts -> osc.ts
  run-rapidlib.ts    entry script: signal -> features -> rapidlib.ts -> osc.ts
  trainer/           local Vite page for recording RapidLib training examples
data/
  training/rapidlib/   saved example JSON (RapidLib only; Wekinator saves
                       its own project files separately, via its GUI)
  sessions/            SessionLogger output, one file per run, ISO-date name
audio/
  moss.scd            SuperCollider patch
  samples/             field recordings
```

### signal/

Produces frames of raw channel readings (millivolts), from either a
simulator or a real/replayed recording, all behind one interface:

- `interface SignalSource { start(): void; stop(): void; onFrame(cb: (f: Frame) => void): void }`
- `type Frame = { t: number /* ms, simulated time */; channels: number[] /* mV */ }`
- **Simulator**: N channels (default 4, max 8). Each channel = sum of the
  layers in the table above, with seeded randomness for reproducible tests.
  Each layer reaches channel k after a delay = spacing_mm \* k / speed_mm_per_s
  for that layer (spacing default 15 mm). A `speed` option compresses time
  (default 1, dev typically 60). The large depolarisation follows the
  rise/fall/refractory shape with an ~18 h mean interval.
- **CsvReplay**: columns `t_ms,ch1..chN` in mV; same interface; supports
  `speed`.
- Later: a real ADC source (e.g. ADS1115) will implement the same interface.
  When that lands, the simulator and CsvReplay stop being used for the real
  install but stay in the repo for dev/testing without hardware.
- No `Manual` source. We train and demo entirely from CsvReplay (and the
  simulator); there is no need to hand-drive feature values with the mouse
  for this prototype.

### features.ts

Turns raw `Frame`s into the 6 numbers a learning engine can actually learn
from. "Feature" here is the machine-learning sense of the word: a
measurement derived from raw data, not a user-facing capability. Because the
raw signal barely moves second to second, the learning engines never see raw
mV — only these derived numbers, each scaled to 0–1 against a rolling
min/max window:

1. `level` — detrended mean across channels
2. `slope` — rate of change over a window (0.5 = flat)
3. `activity` — short-window standard deviation
4. `spikeRate` — threshold crossings per window (threshold = mean + 1 SD)
5. `travel` — direction of propagation from cross-channel lag (0.5 = none)
6. `eventPhase` — 0-1 through a large depolarisation, 0 when none

Window lengths are in SIMULATED time so they scale with `speed`.

### osc.ts

OSC (Open Sound Control) send/receive using `node-osc`. OSC is a small
UDP network-message protocol, not an oscillator — it is simply how Wekinator
and SuperCollider accept and emit messages. Both engines' entry scripts use
this module to talk to SuperCollider; only `engines/wekinator.ts` also uses
it to talk to Wekinator itself.

### logger.ts

`SessionLogger` appends JSON Lines to `data/sessions/<iso-date>.jsonl`:
timestamp, feature vector, output vector, one line per frame.

### constants.ts

Single source of truth: `N_FEATURES = 6`, `N_OUTPUTS = 6`, ports 6448
(Wekinator in), 12000 (Wekinator out), 57120 (SuperCollider).

### engines/types.ts

```ts
interface MappingEngine {
  addExample(input: number[], output: number[]): void;
  train(): void;
  run(input: number[]): number[];
  saveExamples(path: string): void;
  loadExamples(path: string): void; // retrains after loading
  clear(): void;
}
```

Both engines implement this so `run-wekinator.ts` and `run-rapidlib.ts` can
share as much surrounding code as possible.

### engines/wekinator.ts

Wekinator is a separate GUI desktop app. It is purely reactive: in Run mode
it emits outputs only when inputs arrive. No clock, no memory. Never
reimplement it; this file only sends to and receives from it over OSC.

Project settings created in the Wekinator GUI (must match this code exactly):
6 inputs, 6 outputs, output type "All continuous", listening port 6448,
output host 127.0.0.1, output port 12000.

- Inputs: OSC `/wek/inputs` on 127.0.0.1:6448, exactly `N_FEATURES` floats.
- Outputs: OSC `/wek/outputs` on port 12000, `N_OUTPUTS` floats. Treat them
  as floats and clamp to 0-1; Wekinator can overshoot.
- Saved projects live in `data/training/wekinator/` (written by the app,
  not by this code).
- Only one process can bind port 12000. This file is the single listener;
  SuperCollider never listens on 12000 directly.
- Known risk: Wekinator must start on boot on the Raspberry Pi, open the
  saved project and enter Run unattended. Do not assume this works; if
  asked, investigate and report rather than guessing.

### engines/rapidlib.ts

- Interactive ML library inspired by Wekinator (Goldsmiths, RAPID-MIX).
  Three model types: Regression (multilayer perceptron), Classification
  (kNN), SeriesClassification (dynamic time warping).
- JS build is compiled from C++ with Emscripten; works in Node and the
  browser.
- JS docs: http://doc.gold.ac.uk/eavi/rapidmix/docs_js/ — read them for the
  exact API instead of guessing method names.
- The npm package was last published in 2018. FIRST task when building this
  file: a ~20-line smoke test (train Regression on four 2-in/1-out examples,
  print predictions). If it fails to load or run in current Node, stop and
  report. Fallback: ml5 neuralNetwork or a small hand-written kNN/MLP behind
  the same `MappingEngine` interface.
- Persist the TRAINING EXAMPLES as JSON in `data/training/rapidlib/`, never
  the library's internal model. Retrain on load (sub-second for small sets).
  The examples file is the instrument and is portable to the browser later.
- Outputs clamped to 0-1 before sending.
- One regression model per output is acceptable if it maps better; keep
  that choice inside this file.

### trainer/

Local page (Vite, plain TypeScript, RapidLib only): six feature sliders, six
output sliders, buttons Record / Train / Run / Save / Load / Clear, example
count. Record captures examples continuously for as long as it is held
(target 1-2 s per state), sourced from live CsvReplay or simulator playback
— not the mouse. In Run mode it displays live features and predicted
outputs. Talks to Node over a WebSocket.

### audio/moss.scd (SuperCollider)

Loads three field recordings from `audio/samples/`. Listens for
`/moss/params` with 6 floats: crossfade A-B, crossfade B-C, grain density,
grain size, filter cutoff, reverb mix. Smooth every parameter with `Lag`.
Include a test routine that sweeps all parameters.

## Coding rules

- TypeScript strict, Node current LTS, ES modules, single package.json and
  tsconfig at the project root. No npm workspaces, no per-folder packages.
- Every source file starts with a 1-4 line header comment stating its
  responsibility, its main exports, and anything it must NOT do (e.g. "no
  hardware imports"). When an edit changes the file's purpose or contract,
  rewrite the header in the same edit. Describe current intent, never
  history; git holds the history.
- Small pure functions; strict types on every frame and vector.
- Local-first: no cloud calls anywhere in the pipeline.
- No UI frameworks. Plain TypeScript + Vite for the trainer page.
- Fail loudly on OSC problems: wrong port, wrong message length, silence > 5 s.

## Testing (Vitest)

Test what is deterministic:

- simulator output ranges, channel count, propagation delay (seeded)
- feature maths against synthetic inputs with known answers (flat, ramp,
  spike train)
- OSC message shape: address, length, all floats
- engine round trip (RapidLib): add examples, save, load into a fresh
  engine, same predictions for the same inputs (within tolerance)
- examples JSON schema validation (RapidLib)

Do NOT write tests for the trained mapping or for Wekinator's own behaviour;
those are judged by ear / by hand.

## Open questions (flag, don't guess)

- The sensing method (biopotential vs conductance), electrode count, and
  whether it's 1 pot or several, are being decided by someone else. Keep N
  channels configurable.
- Whether the sound follows moss time (hours) or exaggerates faster
  components is an artistic decision for the lead artist.
- Whether 8 separately-potted moss samples will be distinguishable from
  each other, or just noisier copies of the same pattern, is unverified —
  see "The signal we are modelling" above.

## npm scripts

Run `/init` to auto-detect and fill these in once the project is
scaffolded. Expected set, matching the file layout above:

| script                 | runs                                             |
| ---------------------- | ------------------------------------------------ |
| `dev:wekinator:sim`    | `run-wekinator.ts` against the simulator         |
| `dev:wekinator:replay` | `run-wekinator.ts` against a CSV file (`--file`) |
| `dev:rapidlib:sim`     | `run-rapidlib.ts` against the simulator          |
| `dev:rapidlib:replay`  | `run-rapidlib.ts` against a CSV file (`--file`)  |
| `trainer`              | Vite dev server for `trainer/`                   |
| `smoke:rapidlib`       | the RapidLib smoke test, run standalone          |
| `test`                 | Vitest, all unit tests                           |

Both `run-*.ts` entry scripts accept `--speed <n>` (time compression) in
both simulator and replay modes.
