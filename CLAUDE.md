# CLAUDE.md — Moss Sound Sculpture (prototype)

> Read automatically by Claude Code at startup. This is a single flat
> TypeScript project, not a monorepo — we are deciding between two learning
> engines and expect to delete the loser once that decision is made, so
> there is no package boundary to maintain in the meantime.

> **A configurable measurement engine.** The code measures any electrical
> source (many things give off currents, with different patterns). What is
> measured and how often are lists in `src/config.ts` (`channelMeasurements`
> for RapidLib, `measurements` for Wekinator); the code does not interpret
> the measurements. Moss is the current
> configuration, not a separate codebase. The only fixed logic is the cycle
> (listen -> measure -> pass on) and the rules that reset it. The earlier
> prototype with six named moss features, one reading per second, is tagged
> `moss-prototype`. Notes: `docs/rate-engine-notes.md`.

## What this is

An interactive sound sculpture. Electrodes in living moss, in several pots
(batteries), pick up its electrical activity. A learning engine maps
measurements of that signal onto numbers that a Max patch (on another
machine for now, later the same Raspberry Pi) turns into sound, live and
indefinitely; there is no fixed track.

Two learning engines, one to be deleted once chosen:

- RapidLib — npm library, in-process. The main path: per-battery and
  whole-sculpture models, spike events, training from plan files.
- Wekinator — external desktop app over OSC. The first prototype: one
  model on measurements averaged across batteries, 6 outputs.

Everything else (signal, measurements, OSC plumbing, logging) is shared code
and must stay engine-agnostic: it must not import or reference either engine.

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

## The real input: LilyGo boards (bio-battery voltage)

The real hardware is a set of LilyGo boards that broadcast OSC over UDP to
port 9000 (we listen on 0.0.0.0), each channel about 5 readings a second,
independently of the others. Each channel has its own address; the plan is
5 boards, four with 2 channels (`a`, `b`) and one with 4 (`a`-`d`), so 12
channels. Configured: `/sw/001` (one channel, older firmware, still what
board 001 sends), `/sw/001a`/`b` (not sending yet: expected after a firmware
fix), `/sw/002a`-`/sw/004b` (sending), `/sw/005a`-`d` (boards still to
come). For each channel address:

| Address              | Value               | When                                     |
| -------------------- | ------------------- | ---------------------------------------- |
| `<channel>/mv`       | one float, mV       | every reading; ~550 mV, varying a few mV |
| `<channel>/act`      | one float, 0-1      | activity computed on the board           |
| `<channel>/spike`    | int 1               | only when the board detects a spike      |

The channels to listen for are a list in `src/config.ts`
(`liveInput.channels`); its order is the channel order (ch1, ch2, ...).

This is a DIFFERENT measurement from the Adamatzky biopotentials above. The
~550 mV is a bio-battery voltage (the moss and its substrate acting as a
cell), not a differential extracellular potential of tenths of a mV to
~30 mV. The table above describes what is happening in the moss; it does not
say what amplitudes, timescales or events will show up in this voltage.
The measurement settings (thresholds in mV, baselines, `MOSS_LARGE_EVENTS`)
were worked out for the biopotential model and must be re-tuned from real
recordings before they mean anything here. Also: each channel reads ~5
times a second, not the 20 the settings expect. Channels on different
boards sit in different pots (or places), so `lag` (travel), which assumes
electrodes in a row on one cushion, may not mean anything across them.

`/act` and `/spike` are the boards' own interpretation. They travel in every
Frame (`activity`, `spikes`), `npm run record` saves them, and RapidLib uses
them: `board activity` is a battery input, and the boards' spikes are
paired with our own detection (see Three layers). `/<board>/scene` (a
board's screen view) is ignored.

Open question, not yet answered: whether 8 separately-potted samples produce
signal that is distinguishable pot-to-pot, or closer to the same pattern plus
noise. The literature only covers one cushion with 8 electrode channels on
it, not 8 separate plants. Treat multi-pot differentiation as something to
verify with a real recording, not something to assume works.

## Architecture

```
SignalSource (simulator | csv replay | live boards over OSC), a Frame every readingIntervalMs
  RapidLib (run-rapidlib.ts):
   -> ChannelMeasurer: each battery alone and vs the others, the group, spike events
      -> spikes sent as they happen; sendRateHz times a second: the channel
         model on every battery, the group model on the whole (in-process)
         -> SessionLogger -> the output: OSC to a configured host and port
  Wekinator (run-wekinator.ts):
   -> Measurer: the measurements list, averaged across channels
      -> Wekinator over OSC -> outputs clamped 0-1 -> SessionLogger -> the output
The output is heard by a Max patch, or audio/moss.scd as a stand-in.
```

The entry scripts (`run-rapidlib.ts`, `run-wekinator.ts`) are the only
places that know the parts: they plug them together in commented steps.
Nothing else imports another part's settings or names the engine or the
sound.

Configuration is injected. `config.ts` defines its shape (`Config`) and
`loadConfig()`, which today hands out the settings written in that file and could later read an
API or a settings page. `loadConfig` runs `checkConfig`, so a bad setting
stops start-up with its name (e.g. `measurements[1].longMemoryMs must be
greater than shortMemoryMs`). Only entry scripts call `loadConfig`; every
other module is handed the values it needs as parameters, with no defaults
read from config.

## File layout (flat, no packages)

```
src/
  config.ts         THE settings (reading interval, measurements list, send rate,
                    outputs, ports), Config shape, loadConfig, checkConfig
  signal/          SignalSource interface, Simulator, CsvReplay (index.ts)
  measurements/
    types.ts            the Measurement shape (one per type) and Reading
    start-measurement.ts  one entry -> listen, calculate, scale; checkMeasurement
    measurer.ts         Measurer: runs the list over each frame
    measurement-stream.ts  source -> measurer -> latest measurements sent at a fixed rate
    channel-measurer.ts    ChannelMeasurer: each channel alone and vs the others,
                        the group, and confirmed spike events (RapidLib)
    calculations/       running averages, crossing counting, interval averaging,
                        rolling ranges, time buckets, event tracking
  osc/              OSC messages, sender (can broadcast), receiver (node-osc)
  logger.ts         SessionLogger (JSON Lines writer)
  engines/
    wekinator.ts     WekinatorEngine: Wekinator over OSC, outputs clamped 0-1
    rapidlib.ts      RapidLibEngine: RapidLib regression in-process, saves examples
  run-wekinator.ts   entry script: loads config, plugs Wekinator in, sends the output
  record.ts          records the live boards to CSV (no learning engine, no sound)
  run-rapidlib.ts    the same four steps with RapidLib
  training.ts        training plan -> examples (pure); train.ts runs it (npm run train)
  rapidlib-models.ts the group and channel models, built alike for train and run
  smoke-rapidlib.ts  checks RapidLib loads and learns in current Node
  test-fixtures/     test data and fakes, used only by tests
  entry-scripts.requirements.test.ts  smoke tests for train, run-rapidlib, record
data/
  examples/            moss-example.csv: a small committed CSV showing the format
  mock/                generated train/test CSVs (`npm run mock:data` writes the
                       *-fast.csv pair at readingIntervalMs; not in git)
  training/rapidlib/   training plans (committed) and the example JSON
                       `npm run train` makes from them (rebuilt, not committed)
  sessions/            SessionLogger output, one file per run, named by start time (not in git)
  recordings/          `npm run record` output from the live boards (not in git)
audio/
  moss.scd            SuperCollider stand-in listener for the output (testing, demos)
  samples/             field recordings a.wav, b.wav, c.wav (not in git)
```

### signal/

Produces frames of raw channel readings (millivolts), from either a
simulator or a real/replayed recording, all behind one interface:

- `interface SignalSource { start(): void; stop(): void; onFrame(cb: (f: Frame) => void): void }`
- `type Frame = { t: number /* ms, simulated time */; channels: number[] /* mV */; activity?: number[]; spikes?: number[] }`
  (`activity`, `spikes`: the boards' own, live and in recordings only)
- **Simulator**: N channels (default 4, max 16). Each channel = sum of the
  layers in the table above, with seeded randomness for reproducible tests.
  Each layer reaches channel k after a delay = spacing_mm \* k / speed_mm_per_s
  for that layer (spacing default 15 mm). A `speed` option compresses time
  (default 1, dev typically 60). The large depolarisation follows the
  rise/fall/refractory shape with an ~18 h mean interval.
- **CsvReplay**: columns `t_ms,ch1..chN` in mV; same interface; supports
  `speed`. `data/examples/moss-example.csv` (committed) shows the format:
  1 h of mock moss, 4 channels, 1 sample/s. Too short to contain a large
  depolarisation or a settled `travel`; use `npm run mock:data` for that.
  Regenerate with `tsx src/make-mock-csv.ts --hours 1 --seed 1 --out
  data/examples/moss-example.csv`.
- **OscSource** (`signal/osc-source.ts`, not re-exported from `index.ts`):
  the live boards (see "The real input"), one channel per configured
  address. Every `readingIntervalMs` it emits a Frame holding each
  channel's latest mV (`t` = ms since start), its board activity and the
  spikes since the previous Frame. It waits for every channel to report
  once, but only up to the silence limit (5 s). A broken channel (sending
  nothing: never heard from, or silent past the limit; a calm battery still
  sends) is marked in `Frame.broken` (`standIns`; `npm run record` writes
  them in a `stand_ins` column, read back on replay) and reads the average
  of the working channels. Keeps each channel's `latestActivity` and fires `onSpike(channel)`.
  `onError` for a taken port, an unexpected address (reported once each)
  and a channel quiet for over 5 s (named). `readBoardMessage` decodes one packet.
  Real time only (no `speed`). The simulator and CsvReplay stay for
  dev/testing without hardware.
- CSV files may have extra named columns after the channels. `act_chK` and
  `spike_chK` (from `npm run record`, which also writes a first
  `# ch1=/sw/001 ...` comment naming each channel) are read into each Frame;
  others (e.g. `stand_ins`) are ignored.
  At most 16 channels (`MAX_CHANNELS`).
- No `Manual` source. We train and demo entirely from CsvReplay (and the
  simulator); there is no need to hand-drive feature values with the mouse
  for this prototype.

### measurements/

Turns raw `Frame`s into numbers, one per entry in the `measurements` list
(config.ts), in list order. Because the raw signal barely moves second to
second, the learning engine never sees raw mV, only these numbers. What the
numbers mean to the learning engine (its "features") is defined on the
engine's side; this code only follows the list.

Each entry is a plain object: `type` (which calculation), `everyMs` (how
often it listens; 0 = every reading, otherwise the readings in between are
averaged), the calculation's settings, and an optional `scale` (stretch to
0-1 against the range over `overMs`; leave out for the measurement's own
units). Types, defined in `measurements/types.ts`:

- `aboveBaseline`: mV above a baseline that pauses during large events
- `eventPhase`: 0-1 through a large event, 0 when none
- `change`: mV per hour, rising or falling (scaled: 0.5 = flat)
- `spread`: per-channel standard deviation, averaged
- `crossings`: per second, rises above recent average + 1 SD, averaged
- `lag`: -1..1, which way activity moves across channels (scaled: 0.5 = none)

`startMeasurement` (`measurements/start-measurement.ts`) takes one entry and
sets up everything it needs: settings check (errors name the setting, e.g.
`measurements[1].longMemoryMs`), listening at its rate, its calculation, its
scaling. `Measurer` loops over the list and checks frames. Channels become
one number in one place, `acrossChannels` in the same file (the average
today; swap it, or make it a setting, for e.g. median or highest).
`measurements/calculations/` holds the reusable pieces the calculations are
built from (running averages, crossing counter, event tracker, ...); each
measurement gets its own instances, nothing is shared between entries.

Window lengths are in SIGNAL time (the input's own time, which `speed`
compresses in replay and simulation). Changing the list changes the learning
engine's inputs: retrain (in Wekinator, recreate the project with the new
count). OSC lengths, the logger and the terminal all follow the length of the list.

The default list is the moss set from `moss-prototype` plus fast crossings. Its
feature names map onto it as: `level` = aboveBaseline, `slope` = change,
`activity` = spread, `spikeRate` = crossings every 1 s, `travel` = lag,
`eventPhase` = eventPhase, and `fastSpikeRate` = crossings on every reading.
Each one looks at the moss over a particular timescale; see "Timescales".

### Timescales: another way to read the signal and the features

The same design described by timescale: how quickly something in the
signal changes. This sits alongside the feature names above; it does not
replace them.

The moss is always active, but nearly all of its activity is slow:

| Timescale | What happens in the moss | Feature that looks there |
| --- | --- | --- |
| under 1 s | fast spikes (if real, see below) | `fastSpikeRate` (needs fast readings) |
| minutes | spike activity, start of oscillations | `activity` (~5 min), `spikeRate` (10 min), `slope` (5 vs 20 min) |
| ~1 h | medium oscillations (~80 min cycle) | partly `slope`, `activity` |
| hours | spike trains, slow waves (~4.2 h) | `level`, `travel` (looks back 6 h) |
| ~half a day | the scaling window | every feature is scaled 0-1 against the last 12 h |
| ~1 day | large depolarisations (~10 h, every ~18 h) | `eventPhase`, `level` (24 h baseline) |
| weeks | baseline drift, possibly electrode/hydration artefact | none |

Two features are about shape rather than speed: `travel` (which way
activity moves across the electrodes) and `eventPhase` (how far through one
specific event).

What we have learned so far:

- Second to second the raw signal is almost still: a medium oscillation
  changes by ~0.0003 mV per second, far below electrode noise. The sound
  can only move on a human timescale through fast spikes, or through time
  compression (`speed`) in replay.
- Sampling once a second (as in the paper) can only measure rhythms slower
  than one cycle every 2 s (0.5 Hz). Faster rhythms are disguised as slower
  ones (the wagon-wheel effect), so the reported ~1.2 Hz spike rate cannot
  be trusted from 1 sample/s data. The spikes may be real; their rate is
  uncertain.
- Anything that rises and falls between two samples is never recorded, and
  no learning engine can recover it later. With fast sampling (tens to
  hundreds of samples per second), each second can be summarised (largest
  swing, spike count) and folded in as a seconds-scale feature.
- Wekinator has no memory: it maps the current inputs to outputs. Every
  timescale it responds to must come from a feature that hands it over.
- Mock recordings are 24 h long because that is the shortest length that
  reliably holds one full large depolarisation after the features have
  settled (`travel` needs ~3 h, scaling uses 12 h, the baseline ~1 day).
  It is moss time: `--speed 600` replays it in ~2.5 minutes.
- Possible future design (lead artist to decide, ideally after a real fast
  recording shows which timescales carry signal): one feature per timescale
  measuring how much the moss moves at that scale, plus `travel` and
  `eventPhase` as shape features.

### osc/

OSC (Open Sound Control) send/receive using `node-osc`. OSC is a small
UDP network-message protocol, not an oscillator — it is simply how the
board, Wekinator and the output's listeners send and receive messages. Both
engines' entry scripts use `OscSender` for the output; only
`engines/wekinator.ts` also uses this module to talk to Wekinator itself.

- Every value is sent as an OSC float; node-osc would otherwise send whole
  numbers (e.g. a clamped 0 or 1) as ints.
- Receivers bind without port sharing, so a second listener on a port fails
  at start instead of silently splitting messages.
- `OscSender` switches broadcast on, so a host such as `255.255.255.255`
  reaches every listener on the network. UDP gives no error when nobody is
  listening, so the program cannot tell whether its output is heard; a
  listener reports that on its own side (`moss.scd` does).

### logger.ts

`SessionLogger` writes one file per run, named by the run's start time
(`data/sessions/2026-10-20T09-15-02.123Z.jsonl`; colons become dashes), one
JSON line per send tick: `timestamp` (wall clock, ISO 8601), `simulatedTimeMs`
(the frame's moss time, so logs line up with the signal even at high
`speed`), `measurements` and `outputs`. Wekinator: the measurements and its
6 outputs. RapidLib: the group's inputs, and the group's outputs followed by
every battery's.

### config.ts

The settings (`SETTINGS`), their shape (`Config`), `loadConfig` and
`checkConfig`, in one file. Edit `SETTINGS` to measure a different
electrical source:

- `readingIntervalMs` — time between readings (50 ms = 20 per second). The
  simulator and mock CSV writer use it; a replayed file keeps its own rate
  and the run script warns if it is slower.
- `measurements` — what is measured, in order, one object each (see
  measurements/ above). `MOSS_LARGE_EVENTS` holds the large-event settings
  two entries spread in.
- `sendRateHz` — how often the latest measurements go to the learning engine.
- `liveInput` — the boards: host 0.0.0.0, port 9000, and `channels`, one
  address per channel in channel order. Adding a board = adding its lines.
  `ignore` lists message kinds that are not readings (`scene`: a board's
  screen view), dropped silently.
- `brokenBatteries` — a battery sending nothing (see OscSource): `"fillIn"`
  = it reads the working batteries' average and counts like any other;
  `"leaveOut"` = no `/moss/battery` for it, and it is left out of the group
  inputs and of every `vs others` comparison (the session log shows its
  outputs as -1). Training never takes battery examples from a broken one.
- `channelMeasurements` — what each battery is measured by for RapidLib, on
  short timescales (30 s to 30 min) so they settle within a session; each is
  also compared with the other batteries. `measurements` above is
  Wekinator's input only.
- `spikes` — our own spike detection (`deviations` above the last
  `thresholdMemoryMs`; nothing is detected or sized until that much signal
  has been heard) and how it is paired with the boards' spikes. Each spike
  has a strength (0-1: the jump's size in standard deviations above the
  battery's normal, 1 at `fullStrengthDeviations`) and a confidence (1 when
  the board and our detection both see it within `confirmWithinMs`,
  `unconfirmedConfidence` (0.5) when only one does). Both fade out of the
  inputs over `fadeMs`.
- `channelOutputCount` (3) — numbers per battery from the channel model.
- `rapidlib.groupExamplesFile`, `rapidlib.channelExamplesFile` — where
  `npm run train` saves each model's examples and `run-rapidlib.ts` loads them.
- `outputCount` (6), ports: live input 9000, Wekinator 6448 in / 12000 out,
  the output 7400 (below).
  `checkConfig` refuses two settings on the same port.
- `output` — where the learning engine's outputs go for any listener (e.g.
  a Max patch, or `audio/moss.scd` as a stand-in; the code does not know or
  name what listens): `host`, `port` (7400), and three addresses:
  `address` (`/moss/outputs`: the whole group, `outputCount` floats 0-1;
  all Wekinator sends), `channelAddress` (`/moss/battery`: channel number
  from 1, then `channelOutputCount` floats, one message per battery) and
  `spikeAddress` (`/moss/spike`: channel number, strength 0-1, confidence
  0.5 or 1, sent when a spike is decided). All floats. Host
  `255.255.255.255` broadcasts on the network, so a listener on another
  machine on the same Wi-Fi receives it on that port, the way we receive the
  boards; set `127.0.0.1` when the listener runs on the same machine (the Pi).
  No heartbeat: if nothing listens, the outputs are lost silently.

Only entry scripts call `loadConfig`; they pass the values in.

### The two engines

They do not share an interface: Wekinator is an outside app reached over OSC
and trained in its own window; RapidLib runs in-process and is trained by
`npm run train`. Which one runs is which entry script runs (`run-wekinator.ts`
or `run-rapidlib.ts`); everything else (signal, measurements, logger,
output) is shared and knows neither. Do not build a common engine interface
until a third engine, or a real need to swap them at run time, appears.

### engines/wekinator.ts

Wekinator is a separate GUI desktop app. It is purely reactive: in Run mode
it emits outputs only when inputs arrive. No clock, no memory. Never
reimplement it; this file only sends to and receives from it over OSC.

Project settings created in the Wekinator GUI (must match this code exactly):
as many inputs as the `measurements` list has (7 by default), 6 outputs,
output type "All continuous", listening port 6448, output host 127.0.0.1,
output port 12000.

- Inputs: OSC `/wek/inputs` on 127.0.0.1:6448, one float per configured
  measurement (7 by default, so the project needs 7 inputs).
- Outputs: OSC `/wek/outputs` on port 12000, `outputCount` floats. Treat them
  as floats and clamp to 0-1; Wekinator can overshoot.
- Saved projects live in `data/training/wekinator/` (written by the app,
  not by this code).
- Only one process can bind port 12000. This file is the single listener;
  Nothing else listens on 12000.
- Known risk: Wekinator must start on boot on the Raspberry Pi, open the
  saved project and enter Run unattended. Do not assume this works; if
  asked, investigate and report rather than guessing.

`run-wekinator.ts` is ONE program built from small, separately understandable
modules (lead artist's design; keep it that way, no monolithic file):

1. stream the moss signal (signal source) -> transform it (measurements)
2. log, then send the measurements to the ML module (Wekinator, /wek/inputs)
3. listen to the ML module's output (/wek/outputs) -> transform it (clamp)
4. log, then send to the configured output (host, port, address)

Logging is a standalone, reusable function. All four steps are wired in
`run-wekinator.ts` in that order (steps 1-2 via
`measurements/measurement-stream.ts`). Each session-log
line pairs the outputs with the measurements that produced them. Failures are
printed as `ERROR:` lines and the run carries on, so a training session
survives Wekinator not answering while it records.

Training with mock data: `npm run mock:data` writes
`data/mock/moss-train-fast.csv` and `moss-test-fast.csv` (24 h each at
readingIntervalMs, different seeds, each starting when no channel is
mid-event; ~78 MB each). Replay the train file while recording examples in
Wekinator, train, then replay the test file in Run mode. The 1-reading-per-
second `moss-train.csv`/`moss-test.csv` from `moss-prototype` still replay, but the
every-reading crossings then only see slow readings.

### engines/rapidlib.ts, training and run-rapidlib.ts

- RapidLib: interactive ML library inspired by Wekinator (Goldsmiths,
  RAPID-MIX), compiled from C++ with Emscripten; works in Node and the
  browser. JS docs: http://doc.gold.ac.uk/eavi/rapidmix/docs_js/ — read them
  for the exact API instead of guessing method names.
- The npm package (`rapidlib@1.2.0`, built 2017) loads and learns in Node 24
  (`npm run smoke:rapidlib`). On import it prints a banner and an
  `Invalid asm.js` warning (it then runs as plain JS); harmless. Its
  training is deterministic (same examples, same predictions).
- `RapidLibEngine` uses Regression (a small neural network per output),
  clamps outputs to 0-1, and saves the EXAMPLES, never the model, together
  with a description of the inputs (the measurement list). Loading examples
  made for different inputs or output count fails, naming why, so a changed
  measurement list is never silently mis-mapped (Wekinator cannot tell).
  Retrains on load. The examples file is the instrument and is portable to
  the browser trainer later.
- Training time grows with example count (~0.2 s for 40, ~12 s for 3,000),
  so plans sample a few examples per second of each stretch, not every
  reading; neighbouring readings are nearly identical anyway.

**Three layers.** `run-rapidlib.ts` sends what Max composes with:

1. Spike events (a rule, not ML): `/moss/spike <channel> <strength>
   <confidence>`. Strength from the jump's size, 0-1; confidence 1 when our
   detection and the board's both see it, 0.5 when one does.
2. Each battery's voice: one channel model, trained on whichever batteries
   the plan names and run on every battery (including ones never recorded,
   e.g. 005): `/moss/battery <channel> <3 numbers>`. Its inputs
   (`ChannelMeasurer`): each channel measurement on that battery alone, the
   same minus the other batteries' average, the board's activity, and the
   fading spike strength and confidence. One measurement counts runs: small
   jumps in quick succession (10 s), beside the same count over a minute. Each battery is scaled against its own past, so
   offsets between batteries (the `b` channels sit ~10 mV higher) do not
   matter.
3. The whole sculpture: one group model: `/moss/outputs <6 numbers>`. Inputs:
   each measurement's average across batteries, how far the batteries
   differ (standard deviation), and the average spike strength and confidence.

A broken battery (sending nothing) is filled in or left out as
`brokenBatteries` says; filled in, its outputs mean nothing until it sends
again.

**Training plan** (a JSON file, e.g. `data/training/rapidlib/example-plan.json`):
`examplesPerSecond` (default 1) and `recordings`, each a CSV `file` with
`examples`: `{ "from": "m:ss", "to": "m:ss", "outputs": [6 numbers 0-1] }`
for the group model and/or `"channel": "ch4", "channelOutputs": [3 numbers]`
for the channel model (channel names as in the recording's header and its
`# ch1=/sw/001 ...` comment). Times count from the recording's first row.
Several recordings may be combined.

A plan may also (or only) hold `situations`: described moments, written
from educated presumptions, including ones not yet recorded. Each sets
inputs by name (`"battery": { "spike strength": 0.8, "stirred up now": 0.1 }`
with `channelOutputs`, and/or `"group": {...}` with `outputs`); inputs not
named stay at rest (0; `drifting` 0.5 = steady). Values -1..1 (`vs others`
and `difference` can be negative). Names: each channel measurement's
`name` in config, `<name> vs others`, `board activity`, `spike strength`,
`spike confidence`; for the group, `<name> average`, `<name> difference`,
`spike strength`, `spike confidence`. A misspelt name is refused with the
list of names. Each situation adds `weight` (default 10) identical examples.
`data/training/rapidlib/situations-plan.json` holds the first set, with the
proposed output meanings (battery: presence, tension, motion; group: unity,
density, energy, register, tension, space). Renaming a measurement changes
the inputs' description, so examples must be retrained (`npm run train`).

`npm run train -- <plan.json>` runs
each recording through `ChannelMeasurer` at full speed (fresh per
recording), takes examples through each stretch, trains each model that has
examples, prints how closely each stretch is reproduced, and saves to the
`rapidlib` files (a model with no examples in the plan keeps its file). It
warns when a stretch starts before the inputs have settled (the longest
window, memory or scaling range, or the spike threshold memory); such
examples do not mean what they will mean live.

`run-rapidlib.ts` loads both files at start (stopping with a hint to run
`npm run train` if one is missing or does not fit) and runs: signal ->
ChannelMeasurer (spike events sent at once) -> each send tick, the channel
model on every battery and the group model on the whole, in-process -> log
-> the output. Each session-log line holds the group's inputs and, as
`outputs`, the group's outputs followed by every battery's.

### trainer/ (not started; may not be needed)

The original plan was a local page (Vite, plain TypeScript) with sliders
and Record / Train / Run buttons for recording RapidLib examples by ear.
Training plans (recording stretches and described situations) now cover
training from files; build the page only if training by ear while
listening turns out to be needed.

### audio/moss.scd (SuperCollider stand-in)

A stand-in for whatever listens to the output (the real one is a Max patch
on another machine, later on the same Pi). It exists for testing and demos:
run it instead of the real listener to hear that the whole chain works. The
Node code knows nothing about it; it listens where any patch would, on the
port and address set in `output` in `src/config.ts` (7400, `/moss/outputs`),
copied at the top of the patch. Keep the two in step by hand.

Runs headless via `audio/run.sh` (`npm run audio`; `npm run audio:test` for
the sweep; add `mute` to check the wiring silently). The SuperCollider IDE is
not needed (it is handy for listening and tweaking). On boot the patch opens
the output port and exits with a clear error if another program (e.g. the
real listener, on the same machine) already holds it. Only one listener per
port per machine.

Keep the patch independent of the machine's SuperCollider setup:

- `run.sh` starts sclang with `audio/sclang_conf.yaml` (no quarks; a broken
  quark stops the whole class library compiling) in daemon mode (`-D`).
- The patch boots its own named server on port 57150 with built-in UGens
  only, so a user `startup.scd` that reboots the default server, or broken
  third-party plugins, cannot interfere. No audio inputs, so no microphone
  permission is needed.
- In daemon mode sclang ignores Ctrl-C, and a stopped sclang leaves its
  server running (and sounding). `run.sh` therefore traps Ctrl-C/SIGTERM and
  stops both.

**Sound sources.** Three sources, A, B and C. Each is a field recording from
`audio/samples/` (`a.wav`, `b.wav`, `c.wav`) when that file exists. When it
does not, generate a ~30 s stand-in into the same buffer slot, in the spirit
of early-1970s modular synthesis:

- A: sine drone — two slightly detuned sines beating slowly, gentle vibrato
- B: FM / ring-modulated tone — metallic, slowly shifting partials
- C: filtered noise — wind- or rain-like, the closest to a field recording

Everything downstream treats stand-ins and recordings identically (granular
playback from a buffer), so dropping real recordings in later changes nothing
else: the 6 parameters and any trained mappings keep their meaning. Post
which slots are stand-ins on boot.

**Parameters.** Listens for `/moss/outputs` with 6 floats, all 0-1. Slot
assignments: crossfade A-B, crossfade B-C, grain density, grain size, filter
cutoff, pitch. Smooth every parameter with `Lag`.

- `pitch`: grain playback rate, ±1 octave around the source's own pitch
  (0.5 = unchanged).

What each of the 6 slots controls is defined in ONE commented table near the
top of the file, so a slot can be reassigned by editing one line. Every
control is implemented, including ones not currently assigned to a slot,
which then sit at a fixed default set in the same table:

- `reverb`: wet/dry mix; unassigned, fixed at a moderate default.
- `source`: one control across all three sources (0 = A, 0.5 = B, 1 = C),
  an alternative to the two crossfades if a slot needs freeing.

It plays only the whole-sculpture layer (`/moss/outputs`, 6 numbers);
RapidLib's battery and spike layers are for Max and are ignored here. What
the 6 numbers control is decided here (the proposed meanings in training
plans are for Max). Reassigning a slot does not break a trained mapping, but the
output values in its examples were chosen by ear for the old control. Revisit
the examples for that slot (RapidLib retrains itself on load; Wekinator
needs re-recording) if the new control should respond deliberately.

**Reporting.** Every 5 s, print how many `/moss/outputs` arrived, or warn
that none did. This is how a demo shows the chain is working; nothing is
sent back to Node.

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
- Local-first: no cloud calls anywhere.
- No UI frameworks. Plain TypeScript + Vite for the trainer page.
- Fail loudly on OSC problems we can see: wrong port, wrong message length,
  silence > 5 s on anything we listen to. Silence at the output's listener
  is reported by the listener, since UDP cannot tell the sender.

Design principles (learned the hard way; follow them before adding code):

- The code follows a definition; it does not make one. What the learning
  engine is fed is defined in configuration. The code measures what the
  config lists and never names, interprets or hard-codes those numbers.
- Configuration is data, injected. Entry scripts call `loadConfig()` and
  pass values down as parameters; no other module reads the settings or
  falls back to config defaults. Where config comes from (a file today, an
  API or GUI later) must not matter to the rest of the code.
- Something configurable is plain data plus one function that turns it
  into a working thing (e.g. a `Measurement` object and `startMeasurement`).
  No name registries, no one-file-per-named-instance, no shared state
  between configured entries.
- Refactors shrink the code. Replace files rather than add them; if a
  change grows the codebase, say why before doing it. Do not build a
  general mechanism (selectors, plug-in shapes) until there are at least
  two real cases to generalise from.
- Which parts are plugged together is code, not config: each run has a
  named entry script (`run-wekinator.ts`) that wires its parts in readable,
  commented steps.
- Name things for what they do to the signal, in plain words. No
  acronyms, single letters or maths jargon; no domain or ML vocabulary in
  generic code.
- Keep one place for each decision (e.g. how channels are combined:
  `acrossChannels`), so changing it, or making it a setting, is one edit.
- SOLID, in this project's terms: one job per module (stated in its
  header); a new kind of measurement or setting is added in one place;
  stand-ins (fake sources, other engines) behave as callers of the real
  part expect; each part receives only the values it uses, never the whole
  config; parts are handed their dependencies by the entry script, and a
  component is reused by creating another instance, not by sharing one.
- Work test-first (TDD), with requirement tests written as behaviour (BDD:
  a situation, then what the program must do, in plain words). Red: write
  the test and see it fail. Green: the least code that passes. Refactor:
  improve with every test passing.
- Commits follow that cycle: commit at green (the test with the code that
  passes it), commit each refactor separately with the suite green, never
  commit a failing suite. Each message says why.

## Testing (Vitest)

Test what is deterministic:

- simulator output ranges, channel count, propagation delay (seeded)
- measurement maths against synthetic inputs with known answers (flat, ramp,
  spike train)
- OSC message shape: address, length, all floats
- engine round trip (RapidLib): add examples, save, load into a fresh
  engine, same predictions for the same inputs (within tolerance)
- examples JSON schema validation (RapidLib)
- the entry scripts end to end (`entry-scripts.requirements.test.ts`): train
  from a plan, replay a recording through run-rapidlib to the end (all three
  layers and the log), record live messages to a CSV that replays. Each
  script exports a function that is handed its settings (`trainFromPlan`,
  `startRapidLibRun`, `startRecording`); only its command-line `main`
  loads the config.

Do NOT write tests for the trained mapping or for Wekinator's own behaviour;
those are judged by ear / by hand.

Two kinds of test, kept apart:

- Requirement tests say what the program must do, in terms a reader of
  this file would recognise (`*.requirements.test.ts`, e.g. `measurements/measurer.requirements.test.ts`,
  `config.requirements.test.ts`). They
  survive refactors; if a refactor breaks one, the refactor is wrong. If a
  requirement is not yet covered, write its test before refactoring that
  code.
- Unit tests check one building block (plain `*.test.ts`: `measurements/calculations/*.test.ts`,
  `helpers.test.ts`). When the block goes, its tests go with it; do not keep
  tests for code that no longer exists.

Configuration is live data, not code: a test must never fail because
someone edited the settings. Tests never call loadConfig or read
`SETTINGS`; they pass their own values in, the same way entry scripts pass
the loaded config. `test-fixtures/moss-measurements.ts` holds the moss
measurement settings the known answers were worked out for (test data, not
config); `test-fixtures/hand-driven-source.ts` is a fake signal source. A bad
configuration is caught at start-up instead: the program stops and names the
setting.

## Open questions (flag, don't guess)

- The sensing method (biopotential vs conductance), electrode count, and
  whether it's 1 pot or several, are being decided by someone else. Keep N
  channels configurable.
- Whether the sound follows moss time (hours) or exaggerates faster
  components is an artistic decision for the lead artist.
- Whether 8 separately-potted moss samples will be distinguishable from
  each other, or just noisier copies of the same pattern, is unverified —
  see "The signal we are modelling" above.
- In production, session logs should go from the Pi to an external device
  (several hundred MB a day at 20 lines a second, more with 13 batteries);
  how is not decided yet.
- Known limitation (Wekinator's measurements): the event tracker learns its
  baseline from the start of the signal. A recording that starts partway through a large depolarisation
  (on any channel) gives a wrong baseline and false events until it recovers.
  Mock data avoids this; real recordings and installation start-up may not.

## npm scripts


| script                 | runs                                             |
| ---------------------- | ------------------------------------------------ |
| `dev:wekinator:sim`    | `run-wekinator.ts` against the simulator         |
| `dev:wekinator:replay` | `run-wekinator.ts` against a CSV file (`--file`) |
| `dev:wekinator:live`   | `run-wekinator.ts` against the live boards       |
| `record`               | records the live boards to CSV (`--out <file>`)  |
| `dev:rapidlib:sim`     | `run-rapidlib.ts` against the simulator          |
| `dev:rapidlib:replay`  | `run-rapidlib.ts` against a CSV file (`--file`)  |
| `dev:rapidlib:live`    | `run-rapidlib.ts` against the live boards        |
| `train`                | trains RapidLib from a plan (`-- <plan.json>`)   |
| `smoke:rapidlib`       | the RapidLib smoke test, run standalone          |
| `test`                 | Vitest, all tests                                |
| `typecheck`            | `tsc --noEmit`                                   |
| `audio`                | `audio/run.sh`: moss.scd listening on the output |
| `audio:test`           | `audio/run.sh test`: sweeps every control        |
| `mock:data`            | writes data/mock/moss-train-fast.csv and moss-test-fast.csv |

Both `run-*.ts` entry scripts take `--mode sim`, `--mode replay --file
<csv>` or `--mode live`, plus `--speed <n>` (time compression, default 1)
in sim and replay. `run-rapidlib` also takes `--record` in live mode: it
saves what it hears to the same CSV `npm run record` writes
(`data/recordings/<start time>.csv`), since only one program can hold the
boards' port: `npm run dev:rapidlib:live -- --record`.
Shared parts live in `config.ts` (loadConfig), `run-options.ts` (flags,
signal source) and `measurements/measurement-stream.ts` (sends the latest
measurements sendRateHz times a second, however slowly readings arrive,
because Wekinator only answers when inputs arrive).
`dev:wekinator:sim` and `dev:rapidlib:sim` run at `--speed 60`; pass extra flags after `--`, e.g.
`npm run dev:wekinator:replay -- --file data/moss.csv --speed 3600`.
