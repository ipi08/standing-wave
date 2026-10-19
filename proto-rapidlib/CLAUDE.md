# CLAUDE.md — Prototype B: RapidLib

Read together with the root CLAUDE.md. Here the learning engine runs inside
our own Node process (and later the browser) via the `rapidlib` npm package.

## About RapidLib

- Interactive ML library inspired by Wekinator (Goldsmiths, RAPID-MIX).
  Three model types: Regression (multilayer perceptron), Classification
  (kNN), SeriesClassification (dynamic time warping).
- JS build is compiled from C++ with Emscripten; works in Node and the browser.
- JS docs: http://doc.gold.ac.uk/eavi/rapidmix/docs_js/ — read them for the
  exact API instead of guessing method names.
- The npm package was last published in 2018. FIRST task: a ~20-line smoke
  test (train Regression on four 2-in/1-out examples, print predictions).
  If it fails to load or run in current Node, stop and report. Fallback:
  ml5 neuralNetwork or a small hand-written kNN/MLP behind the same interface.

## Design rules

- Wrap the library behind an interface so it can be swapped:
  ```ts
  interface MappingEngine {
    addExample(input: number[], output: number[]): void
    train(): void
    run(input: number[]): number[]
    saveExamples(path: string): void
    loadExamples(path: string): void   // retrains after loading
    clear(): void
  }
  ```
- Persist the TRAINING EXAMPLES as JSON in `data/training/rapidlib/`, never the
  library's internal model. Retrain on load (sub-second for small sets).
  The examples file is the instrument and is portable to the browser.
- Outputs clamped to 0–1 before sending.
- One regression model per output is acceptable if it maps better; keep that
  choice inside the engine implementation.

## Files to build

- `src/smoke.ts` — the smoke test above.
- `src/engine.ts` — MappingEngine + RapidLib implementation.
- `trainer/` — local page (Vite, plain TypeScript): six feature sliders, a 2D
  pad driven by the mouse, six output sliders, buttons Record / Train / Run /
  Save / Load / Clear, example count. Record captures examples continuously
  for as long as it is held (target 1–2 s per state). In Run mode it displays
  live features and predicted outputs. Talks to Node over a WebSocket.
- `src/runtime.ts` — SignalSource -> FeatureExtractor -> engine -> OSC
  `/moss/params` on 57120, with SessionLogger. Modes: manual, auto --speed,
  replay --file. Loads the examples file at boot. This is the headless script
  for the Raspberry Pi.

## npm scripts
`smoke`, `trainer`, `run:auto`, `run:replay`.

## Tests
- Engine round trip: add examples, save, load into a fresh engine, same
  predictions for the same inputs (within tolerance).
- Examples JSON schema validation.
- OSC message shape to SuperCollider.
No tests of whether the mapping "sounds right".

## Stretch (only when asked)
SeriesClassification (DTW) on features downsampled to one point per minute,
to recognise the shape of a large depolarisation and trigger a sound section.
