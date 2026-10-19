# CLAUDE.md — Prototype A: Wekinator

Read together with the root CLAUDE.md. This folder contains only the glue
around the Wekinator desktop app. Never reimplement Wekinator.

## How Wekinator fits

- Wekinator is a separate GUI app. It is purely reactive: in Run mode it
  emits outputs only when inputs arrive. No clock, no memory.
- Project settings the developer creates in the GUI (must match code):
  6 inputs, 6 outputs, output type "All continuous", listening port 6448,
  output host 127.0.0.1, output port 12000.
- Inputs: OSC `/wek/inputs` on 127.0.0.1:6448, exactly `N_FEATURES` floats.
- Outputs: OSC `/wek/outputs` on port 12000, `N_OUTPUTS` floats. Treat them as
  floats and clamp to 0–1; Wekinator can overshoot.
- Saved projects live in `data/training/wekinator/` (written by the app).

## Files to build

- `src/input.ts` — runs a SignalSource + FeatureExtractor from the shared
  packages and sends features to 6448 at 20 Hz.
  - `--mode manual`: serves a small local page (Vite, no framework) with six
    feature sliders and a 2D pad driven by the mouse (X = level, Y = activity
    by default, configurable). Used to hold a state while recording examples.
  - `--mode auto --speed <n>`: simulator with time compression.
  - `--mode replay --file <csv> --speed <n>`: real recordings.
  - Show the current feature values in the terminal or page.
- `src/output.ts` — listens on 12000, clamps, forwards as `/moss/params` to
  SuperCollider on 57120, logs every frame with SessionLogger. Warns if no
  input arrives for 5 s (Wekinator not running or not in Run mode).

Only one process can bind port 12000, so output.ts is the single listener and
SuperCollider never listens on 12000 directly.

## npm scripts
`dev:manual`, `dev:auto`, `dev:replay`, `output`.

## Tests
- OSC message shape sent to 6448 (address, length, floats only).
- Clamping and forwarding in output.ts using a fake OSC packet.
No tests of Wekinator's behaviour.

## Known risk
Wekinator must start on boot on the Raspberry Pi, open the saved project and
enter Run unattended. Do not assume this works; if asked, investigate and
report rather than guessing.
