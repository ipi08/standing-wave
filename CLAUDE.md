# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Engine-specific rules live in `proto-wekinator/CLAUDE.md` and `proto-rapidlib/CLAUDE.md`.

## What this is

An interactive sound sculpture. Electrodes in a living moss cushion pick up its
electrical activity. A learning engine maps features of that signal onto
parameters that morph field recordings. The sound is generated live and
indefinitely from the signal; there is no fixed track.

We are building two proofs of concept that differ ONLY in the learning engine:
- `proto-wekinator/` — Wekinator desktop app, reached over OSC
- `proto-rapidlib/` — RapidLib library, called in-process from Node

Everything else is shared and must stay engine-agnostic.

## The signal we are modelling (do not assume fast data)

From Adamatzky's 178 h recording of the moss Brachythecium rutabulum (Royal
Society Open Science, 2026; 2024 bioRxiv preprint), needle electrodes 1–2 cm
apart, 8 differential channels, 1 sample/s:

| Layer | Amplitude | Timescale |
| --- | --- | --- |
| Fast spikes | ~0.4 mV | reported ~1.2 Hz (uncertain: above the 0.5 Hz limit of 1 sample/s) |
| Medium oscillations | ~0.25 mV | ~1 h each, period ~80 min |
| Spike trains | small | 5–7 spikes, each 0.6–0.8 h |
| Slow waves | dominant | ~4.2 h each |
| Large depolarisation | +30 mV / −31 mV | 6.2 h rise, 1.3 h fall, 2.8 h refractory, ~every 18 h |
| Baseline drift | unknown | days (may be electrode/hydration artefact) |

Signals propagate between electrodes with delay: ~0.2 mm/s (fast),
~0.02 mm/s (intermediate), <0.005 mm/s (slow).

Consequence: second to second the raw signal is nearly static. Never design
for mouse-speed gestures. Movement comes from FEATURES of the signal.

## Architecture

```
SignalSource (manual | simulator | csv replay | later ADC)
   -> FeatureExtractor (6 normalised features, 10–20 Hz)
      -> MappingEngine (Wekinator via OSC  |  RapidLib in-process)
         -> OSC /moss/params (6 floats, 0–1) -> SuperCollider on 127.0.0.1:57120
   -> SessionLogger (JSON Lines: timestamp, features[], outputs[])
```

## Shared packages

### packages/signal
- `interface SignalSource { start(): void; stop(): void; onFrame(cb: (f: Frame) => void): void }`
- `type Frame = { t: number /* ms, simulated time */; channels: number[] /* mV */ }`
- **Simulator**: N channels (default 4, max 8). Each channel = sum of the layers
  above, with seeded randomness for reproducible tests. Each layer reaches
  channel k after a delay = spacing_mm * k / speed_mm_per_s for that layer
  (spacing default 15 mm). `speed` option compresses time (default 1, dev
  typically 60). The large depolarisation follows the rise/fall/refractory
  shape with an ~18 h mean interval.
- **CsvReplay**: columns `t_ms,ch1..chN` in mV; same interface; supports speed.
- **Manual**: feature values set externally (sliders / mouse); used for training.
- Later: **Ads1115Source** (differential, highest gain). Keep hardware code
  isolated so nothing else imports it.

### packages/features
Six features, each scaled to 0–1 against a rolling min/max window:
1. `level` — detrended mean across channels
2. `slope` — rate of change over a window (0.5 = flat)
3. `activity` — short-window standard deviation
4. `spikeRate` — threshold crossings per window (threshold = mean + 1 SD)
5. `travel` — direction of propagation from cross-channel lag (0.5 = none)
6. `eventPhase` — 0–1 through a large depolarisation, 0 when none

Window lengths are in SIMULATED time so they scale with `speed`.
In manual mode the features are set directly and the extractor is bypassed.

### packages/bridge
- OSC send/receive with `node-osc`.
- `SessionLogger` appends JSON Lines to `data/sessions/<iso-date>.jsonl`.
- Config constants in ONE place: `N_FEATURES = 6`, `N_OUTPUTS = 6`, ports
  6448 (Wekinator in), 12000 (Wekinator out), 57120 (SuperCollider).

### audio/moss.scd (SuperCollider)
Loads three field recordings from `audio/samples/`. Listens for
`/moss/params` with 6 floats: crossfade A–B, crossfade B–C, grain density,
grain size, filter cutoff, reverb mix. Smooth every parameter with `Lag`.
Include a test routine that sweeps all parameters.

## Coding rules
- TypeScript strict, Node current LTS, npm workspaces, ES modules.
- Small pure functions; strict types on every frame and vector.
- Local-first: no cloud calls anywhere in the pipeline.
- No UI frameworks. Plain TypeScript + Vite for any page.
- Fail loudly on OSC problems: wrong port, wrong message length, silence > 5 s.

## Testing (Vitest)
Test what is deterministic:
- simulator output ranges, channel count, propagation delay (seeded)
- feature maths against synthetic inputs with known answers (flat, ramp, spike train)
- OSC message shape: address, length, all floats

Do NOT write tests for the trained mapping; it is judged by ear.

## Open questions (flag, don't guess)
- The sensing method (biopotential vs conductance) and electrode count are
  being decided by someone else. Keep N channels configurable.
- Whether the sound follows moss time (hours) or exaggerates faster components
  is an artistic decision for the lead artist.

## Commands

No package.json or scripts exist yet. Once the workspace is bootstrapped, update this section with:
- How to install (`npm install` from root)
- How to run tests (`npm test`, single-package: `npm test -w packages/signal`)
- How to run each prototype's dev modes
- How to start SuperCollider with the synth definition
