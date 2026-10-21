# Rate engine notes

## How it works

`measurements` in `src/config.ts` is a list of plain objects. Each one
produces one number, sent on in list order:

```ts
{ type: "crossings", everyMs: 0, thresholdMemoryMs: 10 * SECOND, windowMs: 10 * SECOND,
  scale: { overMs: 12 * HOUR, minimumRange: 0.2 } }
```

- **`type`** picks the calculation: `aboveBaseline`, `eventPhase`, `change`,
  `spread`, `crossings` or `lag`. What each one gives is listed in
  `src/measurements/types.ts`. The type also decides which other settings the
  compiler expects.
- **`everyMs`** sets how often it listens (0 = every reading). Readings in
  between are averaged.
- **`scale`** is optional. With it, the measurement is stretched to 0-1 over
  `overMs`. Without it, the value goes out in its own units.

`startMeasurement` (`src/measurements/start-measurement.ts`) takes one entry
and sets up everything it needs: listening, the calculation and the
scaling. `Measurer` loops over the list.

The list reaches the code through `loadConfig()` in `src/config.ts`, which
hands out the settings written in that file today and checks every one, naming any bad one.
Only entry scripts call it and pass the values down, so the config could
later come from an API or a settings page without other code changing.

To measure something else, edit the list. Five entries give five numbers.
Whatever receives them (e.g. a Wekinator project) must expect the new count
and order. The program also prints the list at start-up.

To add a new kind of calculation:
1. Add its shape to `Measurement` in `types.ts`.
2. Add one `case` in `startMeasurement`, and in its scaling switch if it
   scales differently.

The compiler flags any switch that's missing the new type.

## Still open

- **Logging size.** Lines carry full-precision numbers at 20 a second, about
  560 MB a day. Options:
  - Round to 4 decimals, which roughly halves it.
  - Log only when a value moves, plus a "still here" line once a minute.
- **Fast CSV replay on a Pi.** Replay loads the whole file into memory: a
  24 h file at 50 ms is about 550 MB. It needs to read the file as a stream
  before any Pi testing with fast files.
- **Warm-up.** Each measurement settles over its own memory (seconds for fast
  crossings, about a day for the baseline). Values before then are rough.

## Where RxJS could fit

RxJS's time operators run on the wall clock. Measurements run on signal time,
which `--speed` compresses. So RxJS suits the plumbing, not the measurements:

- **Steps 3-4 in `run-wekinator.ts`:** engine outputs → log → send becomes
  `outputs$.pipe(tap(log), concatMap(send))`.
- **`measurements/measurement-stream.ts`:** "every tick, send the newest
  measurements" becomes `interval(1000 / sendRateHz).pipe(withLatestFrom(measurements$))`.
- **The silence checks in `osc/`:** these could use `timeout({ each: 5000 })`.
- **Change-based logging:** if built, it could use `distinctUntilChanged`
  merged with a one-minute `interval`.

Trade-offs: one more dependency, and a style that is compact but unfamiliar.
To decide, I suggest a pilot: rewrite only the wiring in `run-wekinator.ts` with RxJS, then
compare it with the current version.
