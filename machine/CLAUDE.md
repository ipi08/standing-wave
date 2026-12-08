# CLAUDE.md — Standing Wave Machine (prototype)

> Read automatically by Claude Code at startup. This is a single flat
> TypeScript project, not a monorepo. `README.md` is the short guide for
> people: what goes in, what comes out, where to find things.

> **A configurable measurement engine.** The code measures any electrical
> source (many things give off currents, with different patterns). What is
> measured and how often is a list in `src/config.ts` (`channelMeasurements`);
> the code does not interpret the measurements. Batteries are the current
> configuration, not a separate codebase. The only fixed logic is the cycle
> (listen -> measure -> pass on) and the rules that reset it. The earlier
> prototype with six named moss features, one reading per second, is tagged
> `moss-prototype`. Wekinator, the first learning engine, has been removed;
> git history holds it.

## What this is

An interactive sound sculpture. Microbial fuel cells ("batteries"), in
several pots, produce a voltage that changes with the life in them. A learning engine maps
measurements of that signal onto numbers that a Max patch (on another
machine for now, later the same Raspberry Pi) turns into sound, live and
indefinitely; there is no fixed track.

The learning engine is RapidLib, an npm library run in-process: per-battery
and whole-sculpture models, spike events, training from plan files.

Everything else (signal, measurements, OSC plumbing, logging) must stay
engine-agnostic: it must not import or reference the engine.

## Background: moss biopotentials in the literature (a different measurement)

**This section is about a different measurement from ours.** It describes
extracellular biopotentials in moss, measured with needle electrodes. We
measure the voltage of microbial fuel cells (see "The real input"). It is
kept as background on what living material can do electrically, not as a
description of our signal, which the code no longer simulates.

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

Consequence, for that signal: second to second it is nearly static, so
usable dynamics come from measurements of it, not the raw mV values, and
from time compression in replay. Our battery voltage also moves only a few
mV, so the same holds: never design for mouse-speed gestures.

## The real input: LilyGo boards (microbial fuel cell voltage)

The real hardware is a set of LilyGo boards that broadcast OSC over UDP to
port 9000 (we listen on 0.0.0.0), each channel about 5 readings a second,
independently of the others. Each channel has its own address; the plan is
5 boards, four with 2 channels (`a`, `b`) and one with 4 (`a`-`d`), so 12
channels. Configured: `/sw/001a`-`/sw/004b` (sending), `/sw/005a`-`d`
(boards still to come). For each channel address:

| Address              | Value               | When                                     |
| -------------------- | ------------------- | ---------------------------------------- |
| `<channel>/mv`       | one float, mV       | every reading; ~550 mV, varying a few mV |
| `<channel>/act`      | one float, 0-1      | activity computed on the board           |
| `<channel>/spike`    | int 1               | only when the board detects a spike      |

The channels to listen for are a list in `src/config.ts`
(`liveInput.channels`), each `{ lilygoBatteryId: "/sw/002a", oscId: 21 }`:
the board's address, and the number the battery is sent with in every
output (board × 10 + channel). The list order is the channel order (ch1,
ch2, ...) in recordings. A replay finds each column's id through the
recording's `# ch1=/sw/001a ...` comment (`batteryIds` in run-rapidlib.ts);
unnamed or unknown columns, and the simulator, take the `oscId` at their
position in the list (past its end, their column number).

This is a DIFFERENT measurement from the Adamatzky biopotentials above. The
~550 mV is the voltage of a microbial fuel cell (microbes in the substrate
generating current), not a differential extracellular potential of tenths of a mV to
~30 mV. The table above describes what is happening in the moss; it does not
say what amplitudes, timescales or events will show up in this voltage.
The measurement settings are first guesses and must be tuned from real
recordings. Also: each channel reads ~5-6 times a second, not the 20 the
settings expect. Channels on different boards sit in different pots (or
places), so nothing travels between them the way it does between electrodes
on one cushion. Measurements of the biopotential's large events and of
travel between electrodes (`aboveBaseline`, `eventPhase`, `lag`) were built
for the earlier prototype and removed, since this signal shows neither;
git history and tag `moss-prototype` hold them.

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
         model on every battery, the choir model on the whole (in-process)
         -> SessionLogger -> the output: OSC to a configured host and port
The output is heard by a Max patch, or audio/standing-wave-machine.scd as a stand-in.
```

The entry scripts (`run-rapidlib.ts`, `train.ts`, `record.ts`) are the only
places that know the parts: they plug them together in commented steps.
Nothing else imports another part's settings or names the engine or the
sound.

Configuration is injected. `config.ts` defines its shape (`Config`) and
`loadConfig()`, which today hands out the settings written in that file and could later read an
API or a settings page. `loadConfig` runs `checkConfig`, so a bad setting
stops start-up with its name (e.g. `channelMeasurements[1].longMemoryMs must be
greater than shortMemoryMs`). Only entry scripts call `loadConfig`; every
other module is handed the values it needs as parameters, with no defaults
read from config.

## File layout (flat, no packages)

```
src/
  config.ts         THE settings (reading interval, channel measurements, send rate,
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
                        rolling ranges, spike confirmation
  osc/              OSC messages and sender (can broadcast), via node-osc
  logger.ts         SessionLogger (JSON Lines writer)
  composition.ts    the health composer: shared key from health, the rules, and the
                    controls (VOICE_CONTROLS) the battery model shapes it with
  notes.ts          note messages (7 numbers, 0-127), the note urges (URGES)
  played-notes.ts   what each battery just played, as battery model inputs
  delta.ts            the delta in the river: leaders (rogue), who is pulled and joins whom,
                    deltas washing away; inputs for the delta's own models, followers for
                    the composer
  engines/
    rapidlib.ts      RapidLibEngine: RapidLib regression in-process, saves lessons
  run-rapidlib.ts    entry script: loads config, plugs the parts together, sends the output
  record.ts          records the live boards to CSV (no learning engine, no sound)
  repair-recordings.ts  npm run repair: recordings and session logs a power cut damaged,
                    cut back to their last whole line (only the end is read)
  training.ts        training plan -> lessons (pure); train.ts runs it (npm run train)
  rapidlib-models.ts the choir and battery models, built alike for train and run;
                    the battery model's inputs and outputs (BATTERY_OUTPUTS)
  session-to-midi.ts a session log -> MIDI file of what the listener was sent
                    (npm run to-midi), to see and hear it without Max
  smoke-rapidlib.ts  checks RapidLib loads and learns in current Node
  test-fixtures/     test data and fakes, used only by tests
  entry-scripts.requirements.test.ts  smoke tests for train, run-rapidlib, record
data/
  examples/            battery-example.csv: a small committed CSV showing the format
  mock/                generated train/test CSVs (`npm run mock:data` writes the
                       *-fast.csv pair at readingIntervalMs; `npm run mock:choir`
                       the choir-<situation>.csv mocks; not in git)
  training/rapidlib/   training plans (committed)
  training/lessons/    choir.json, battery.json: the lessons `npm run train` makes from a plan
                       `npm run train` makes from them (rebuilt, not committed)
  sessions/            SessionLogger output, one file per run, named by start time (not in git)
  recordings/          `npm run record` output from the live boards (in git: the training
                       plan reads them; the Pi's new ones stay local until committed)
docs/
  river-learning.md    the design for the next stage: learning day by day from the
                       batteries, like a river (designed, not built)
max/
  standing-wave-machine.maxpat         Max test patch: udpreceive -> rnbo~ (one inport per
                       output address, each into its layer's [p] subpatcher; gain params
                       at the top) -> MIDI, laid out like npm run to-midi's file;
                       keep its addresses and note format in step with output by hand
  granular-synth.maxpat, additive-synth.maxpat  Synth Building Blocks synths (the SBB
                       package must be installed) playing that patch's MIDI
  swm-synth-control.js the synths' shared Max js: health notes (ch 1-12) sound, movement
                       (13) opens an arp-like octave range, spike (14), CC 71/74/91 and
                       the choir (16) turn dials, per a table per synth; keep its channels
                       in step with the main patch and session-to-midi.ts
pi/
  standing-wave-machine.service  systemd service running `npm run installation` on the
                       Pi at boot (README "Running it on the Pi" installs it)
website/
  README.md            the single-page site built from the installation's data (separate
                       from src/: nothing in src/ imports it or knows of it)
  architecture/        the living architecture document (README.md: data, constraints,
                       decisions, open questions); approaches/ one file per approach;
                       mvp/ one file per MVP version
  demo/                our demo of the site (empty until an approach and tooling are chosen)
  feno-demo/           original/: the lead artist's (FENO) demo HTML as received (never edited)
                       and the Irwell soundscape: the WAV as received (not in git: too big)
                       and a 128 kbps MP3 of it (in git);
                       review.md: our code review of it
audio/
  standing-wave-machine.scd            SuperCollider stand-in listener for the output (testing, demos)
  samples/             field recordings a.wav, b.wav, c.wav (not in git)
```

### signal/

Produces frames of raw channel readings (millivolts), from either a
simulator or a real/replayed recording, all behind one interface:

- `interface SignalSource { start(): void; stop(): void; onFrame(cb: (f: Frame) => void): void }`
- `type Frame = { t: number /* ms, simulated time */; channels: number[] /* mV */; activity?: number[]; spikes?: number[] }`
  (`activity`, `spikes`: the boards' own, live and in recordings only)
- **BatterySimulator**: N channels (default 4, max 16; `--mode sim` makes
  one per `liveInput.channels` entry), behaving like the
  recorded batteries (Nov 2026): a steady level of ~550 mV (b channels ~10
  mV higher), a smooth wander of ~2 mV standard deviation over seconds to
  minutes (a sum of slow sine waves), each battery on its own, board spikes
  at random ~4.5 a minute with a short jump in voltage, and board activity
  around 0.2. For the choir's mock situations it can also start elsewhere
  (`levelMv`) and drift each battery slowly (`mvPerHour`, repeating across
  batteries); the recordings have shown neither yet. `CHOIR_MOCKS` in
  `make-mock-csv.ts` lists the situations (steady, falling, rising, dying,
  flooding, recovering, drifting apart: 6 h, 4 batteries, 5 readings a
  second each; `npm run mock:choir`). Frames carry activity and spikes like live ones. Seeded, so
  tests are reproducible. A `speed` option compresses time (default 1, dev
  typically 60). The numbers it copies are constants at the top of
  `signal/simulator.ts`; update them when recordings show otherwise.
- **CsvReplay**: columns `t_ms,ch1..chN` in mV; same interface; supports
  `speed`. `data/examples/battery-example.csv` (committed) shows the format:
  15 min of simulated batteries, 4 channels, 5 readings a second, with
  board activity and spikes. Longer mock data: `npm run mock:data`.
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

Turns raw `Frame`s into numbers, one per entry in a measurement list
(`channelMeasurements` in config.ts), in list order. Because the raw signal barely moves second to
second, the learning engine never sees raw mV, only these numbers. What the
numbers mean to the learning engine (its "features") is defined on the
engine's side; this code only follows the list.

Each entry is a plain object: `type` (which calculation), `everyMs` (how
often it listens; 0 = every reading, otherwise the readings in between are
averaged), the calculation's settings, an optional `scale` (stretch to
0-1 against its own range over `overMs`, or `between: [bottom, top]` fixed
values in its own units; leave out for the measurement's own units), and an
optional `neutral` (its value in an ordinary moment, where situations leave
it; default 0.5 for a scaled change, else 0). Types, defined in
`measurements/types.ts`:

- `change`: mV per hour, rising or falling (scaled: 0.5 = flat)
- `spread`: per-channel standard deviation, averaged
- `crossings`: per second, rises above recent average + 1 SD, averaged
- `level`: mV, the voltage averaged over `memoryMs` (with a fixed scale: where
  the battery is, which a scale against its own past would hide)

`startMeasurement` (`measurements/start-measurement.ts`) takes one entry and
sets up everything it needs: settings check (errors name the setting, e.g.
`channelMeasurements[1].longMemoryMs`), listening at its rate, its calculation, its
scaling. `Measurer` loops over the list and checks frames. Channels become
one number in one place, `acrossChannels` in the same file (the average
today; swap it, or make it a setting, for e.g. median or highest).
`measurements/calculations/` holds the reusable pieces the calculations are
built from (running averages, crossing counter, rolling range, ...); each
measurement gets its own instances, nothing is shared between entries.

Window lengths are in SIGNAL time (the input's own time, which `speed`
compresses in replay and simulation). Changing the list changes the learning
engine's inputs: retrain (`npm run train`). The logger follows the length of
the list.

### Timescales: another way to read the signal and the measurements

How quickly something in the signal changes, and which of today's
`channelMeasurements` looks there. The moss column is from the biopotential
literature (background above, a different measurement); the battery voltage
may not show it.

| Timescale | What happens in the moss | Measurement that looks there |
| --- | --- | --- |
| seconds | spikes | `runs` (10 s), our spike detection (30 s normal) |
| ~1 min | spike activity | `stirred up now` (30 s), `jumps per minute` |
| minutes | start of oscillations | `restless lately` (5 min), `drifting` (30 s vs 5 min) |
| ~1 h and slower | oscillations, slow waves, large depolarisations, drift | none (scaling looks back at most 30 min) |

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
- The models have no memory: they map the current inputs to outputs. Every
  timescale they respond to must come from a measurement that hands it over.
- Signal time can be compressed: `--speed 600` replays an hour in 6 seconds.
- Real recordings of the battery voltage (Nov 2026, 7 channels, ~1 h) show
  a ±2 mV wander over seconds and no slow movement or events shared
  between batteries.

### osc/

OSC (Open Sound Control) send/receive using `node-osc`. OSC is a small
UDP network-message protocol, not an oscillator — it is simply how the
board and the output's listeners send and receive messages. `run-rapidlib.ts`
uses `OscSender` for the output; the boards are received by
`signal/osc-source.ts` directly.

- Every value is sent as an OSC float; node-osc would otherwise send whole
  numbers (e.g. a clamped 0 or 1) as ints.
- The boards' listener binds without port sharing, so a second program on
  the port fails at start instead of silently splitting messages.
- `OscSender` switches broadcast on, so a host such as `255.255.255.255`
  reaches every listener on the network. UDP gives no error when nobody is
  listening, so the program cannot tell whether its output is heard; a
  listener reports that on its own side (`standing-wave-machine.scd` does).

### logger.ts and session-to-midi.ts

`SessionLogger` writes one file per run, named by the run's start time
(`data/sessions/2026-10-20T09-15-02.123Z.jsonl`; colons become dashes). The
first line, `{"names": {"measurements": [...], "outputs": [...]}}`, names
every value the other lines carry (e.g. `stirred up now average`,
`choir output 1`, `battery 41 tempo`: each battery by its id, its outputs by name). Then one JSON line per send tick: `timestamp` (wall clock, ISO 8601), `simulatedTimeMs`
(the frame's signal time, so logs line up with the signal even at high
`speed`), `measurements` (the choir's inputs) and `outputs` (the choir's
outputs followed by every battery's). Each note sent adds a line with
`timestamp`, `simulatedTimeMs`, `address` and `values`, so the log is the
archive of the ML output.

`session-to-midi.ts` (`npm run to-midi`) reads that archive back as a
MIDI file, a reference rendering to compare the Max patch with: a track per
battery and layer (health, movement, spike): health on the battery's own
channel (1-12), all movement on 13, all spikes on 14, each note with its CC
71/74/91; state as CC 102-104 on the health
tracks; the choir as CC 20 upwards on channel 16. Wall-clock time, one tick
per ms. Its `main` hands `sessionToMidi` the addresses from config.

### config.ts

The settings (`SETTINGS`), their shape (`Config`), `loadConfig` and
`checkConfig`, in one file. Edit `SETTINGS` to measure a different
electrical source:

- `readingIntervalMs` — time between readings (50 ms = 20 per second). The
  simulator and mock CSV writer use it; a replayed file keeps its own rate
  and the run script warns if it is slower.
- `sendRateHz` — how often the models run and their outputs are sent.
- `liveInput` — the boards: host 0.0.0.0, port 9000, and `channels`, one
  address per channel in channel order. Adding a board = adding its lines.
  `ignore` lists message kinds that are not readings (`scene`: a board's
  screen view), dropped silently.
- `brokenBatteries` — a battery sending nothing (see OscSource): `"fillIn"`
  = it reads the working batteries' average and counts like any other;
  `"leaveOut"` = no notes for it, and it is left out of the group
  inputs and of every `vs others` comparison (the session log shows its
  outputs as -1). Training never takes battery lessons from a broken one.
  Either way a broken battery never leads or is pulled in the delta.
- `delta` — the delta in the river (`src/delta.ts`). A battery's now (`nowMemoryMs`)
  against its course (`courseMemoryMs`), minus the river (the median of every
  battery's movement), is how far it strays; against its usual straying
  (RMS, learnt over `usualMemoryMs` only while it is not leading, so a long
  solo does not become ordinary) it leads from `rogueFrom` times, fully at
  `rogueFull`. Nobody leads, and no current is heard, until `usualMemoryMs`
  has been heard; a gap in the signal (the Pi's clock jumping after a power
  cut) counts as a pause. A leader pulls batteries within `reachMv` and
  moving its way (full pull in `joinMs`), may capture one it passes
  (`captureChance`), and deltas wash away over `washMs`, up to
  `currentWashes` times faster in a strong current. Conservative on purpose
  (two brief solos in 4 h of real recording); tuning it needs no retraining.
  Optional: leave `delta` out and nothing of it runs (no measuring, no models,
  no pull in the composer). It is a layer beside the main models, never an
  input to them: its own two RapidLib models (`lessons.deltaBattery`,
  `lessons.deltaChoir`, taught by the plan's `delta` situations) hear only
  `DELTA_BATTERY_INPUTS` / `DELTA_CHOIR_INPUTS`, and `runBattery` / `runChoir`
  in rapidlib-models.ts move the main outputs towards their suggestion by the
  delta's strength (its strongest input): 0 leaves them exactly as they are.
  Without its lessons the main models play alone. Adding inputs to a main
  model would change it even when they are 0 (a network has a slot per
  input), which is why the delta stays beside them.
- `channelMeasurements` — what each battery is measured by for RapidLib, on
  short timescales (30 s to 30 min) so they settle within a session; each is
  also compared with the other batteries.
- `choirMeasurements` — measured on every battery the same way, but heard
  only by the choir model, as each one's average across
  batteries and difference: slow things over hours. Today `health level`
  (the hour's average voltage, fixed scale 0-1200 mV, neutral 0.46 = 550 mV)
  and `health trend` (last 30 min against last 3 h, fixed scale ±20 mV an
  hour, 0.5 steady). First guesses, to tune from a recording several hours
  long; they take hours to settle live. Adding one changes only the group
  model's inputs (retrain); the battery model is untouched.
- `spikes` — our own spike detection (`deviations` above the last
  `thresholdMemoryMs`; nothing is detected or sized until that much signal
  has been heard) and how it is paired with the boards' spikes. Each spike
  has a strength (0-1: the jump's size in standard deviations above the
  battery's normal, 1 at `fullStrengthDeviations`) and a confidence (1 when
  the board and our detection both see it within `confirmWithinMs`,
  `unconfirmedConfidence` (0.5) when only one does). Both fade out of the
  inputs over `fadeMs`.
- The battery model's outputs are not a setting: they are the composer's
  controls (`VOICE_CONTROLS`, composition.ts) and the note urges (`URGES`,
  notes.ts), joined as `BATTERY_OUTPUTS` in rapidlib-models.ts. What the
  choir's `outputCount` values mean is set by training lessons, not code:
  `outputMeanings` in `situations-plan.json`.
- `lessons.choir`, `lessons.battery` — where `npm run train` saves each
  model's lessons (`data/training/lessons/`) and `run-rapidlib.ts` loads them.
- `outputCount` (6), ports: live input 9000, the output 1234 (below).
  `checkConfig` refuses two settings on the same port.
- `output` — where the learning engine's outputs go for any listener (e.g.
  a Max patch, or `audio/standing-wave-machine.scd` as a stand-in; the code does not know or
  name what listens): `host` (127.0.0.1: the RNBO runner beside this program on the Pi),
  `port` (1234,
  the RNBO runner's OSC port), and four addresses:
  `address` (`/standing-wave-machine/choir`: the choir model's `outputCount`
  values as 0-127), and three that carry notes: `healthAddress`
  (`/standing-wave-machine/battery/health`), `movementAddress`
  (`.../battery/movement`), `spikeAddress` (`/standing-wave-machine/spike`).
  Every note is 7 numbers (`NOTE_LENGTH`): battery id, note, velocity,
  duration ms, resonance (CC 71), cutoff (CC 74), reverb (CC 91). Everything
  sent to RNBO is 0-127 except the id and the duration in ms: the
  models' 0-1 is turned into 0-127 in one place, `toMidi` in `notes.ts`; the
  session log keeps 0-1. All sent as OSC floats. Host
  `255.255.255.255` instead broadcasts on the network, so a listener on another
  machine on the same Wi-Fi receives it on that port, the way we receive the
  boards; the Pi's address (README "Finding the Pi's address") reaches
  RNBO from another machine.
  No heartbeat: if nothing listens, the outputs are lost silently.

- `notes` — note messages (`src/notes.ts`): the note range (shared with
  the composer), `urgeFloor` (a movement or spike urge at or below it
  plays nothing), `movementGapMs` (each battery's movement notes at least
  this far apart, so an eager model cannot flood the listener), how long movement and spike notes last (`durationMs`, shortest to
  longest, picked by the model's `duration`), and `history`: how far back
  what each battery played is remembered as model inputs (played-notes.ts).
- `composition` — the health composer (`src/composition.ts`): health zones
  in mV (dying below 200, dense from 800, drowned above 1000), the tempo
  range per zone, steps per pattern, `octaves` (how many octaves a
  pattern's steps range over, centred in the note range; 4 of the 5 that
  36-96 holds), and the ranges the model's controls
  move within: steps changed per bar, key changes per minute, note length
  in steps. `movementInput`: the battery input reported as movement in
  `/battery/state`.
- `output.choirGlideMs` — the choir glides to each new set of group
  outputs over about this long (wall clock; 0 = none), so it drifts instead
  of flickering; the session log and status line show the glided values.
- `output.stateAddress`, `output.stateEveryMs` — each battery's state as
  plain numbers (id, mV, zone 0-3, position in zone, movement, activity).

Only entry scripts call `loadConfig`; they pass the values in.

### engines/rapidlib.ts, training and run-rapidlib.ts

Failures are printed as `ERROR:` lines and the run carries on. Mock data for
training and demos: `npm run mock:data` writes `data/mock/mock-train.csv`
and `mock-test.csv` (2 h of simulated batteries each, at readingIntervalMs,
different seeds).

- RapidLib: interactive ML library inspired by Wekinator (Goldsmiths,
  RAPID-MIX), compiled from C++ with Emscripten; works in Node and the
  browser. JS docs: http://doc.gold.ac.uk/eavi/rapidmix/docs_js/ — read them
  for the exact API instead of guessing method names.
- The npm package (`rapidlib@1.2.0`, built 2017) loads and learns in Node 24
  (`npm run smoke:rapidlib`). On import it prints a banner and an
  `Invalid asm.js` warning (it then runs as plain JS); harmless. Its
  training is deterministic (same lessons, same predictions).
- `RapidLibEngine` uses Regression (a small neural network per output),
  clamps outputs to 0-1, and saves the EXAMPLES, never the model, together
  with a description of the inputs (the measurement list). Loading lessons
  made for different inputs or output count fails, naming why, so a changed
  measurement list is never silently mis-mapped.
  Retrains on load. The lessons file is the instrument and is portable to
  the browser trainer later.
- Training time grows with lesson count (~0.2 s for 40, ~12 s for 3,000),
  so plans sample a few lessons per second of each stretch, not every
  reading; neighbouring readings are nearly identical anyway.

**Three layers.** `run-rapidlib.ts` sends what Max composes with:

1. Spike notes: `/standing-wave-machine/spike <7-number note>`. A spike
   (strength from the jump's size, confidence 1 when our detection and the
   board's both see it, 0.5 when one does) enters the battery's inputs;
   at the next tick its model's `spike urge` decides: above
   `notes.urgeFloor`, a note in the battery's key (height from the
   strength, velocity the urge, the model's duration and CCs);
   otherwise nothing. Trained as an accent in a still battery, skipped in
   a busy one.
2. Each battery's voice: one battery model, trained on whichever batteries
   the plan names and run on every battery (including ones never recorded,
   e.g. 005). Each battery sends health notes as its composed pattern plays
   (`/standing-wave-machine/battery/health`, `composition.ts`). The rules
   keep it coherent (one shared key whose mode follows health, the zone's
   tempo range, the step grid, bar lines); the model's controls
   (`VOICE_CONTROLS`) shape it: tempo within the range, steps changed per
   bar, borrowing from siblings, density (weakest beats drop first; low
   density and long notes make drones), direction, how restless the key is
   (averaged over the batteries; semitones above 0.5, fifths below), and
   each note's velocity, duration, resonance, cutoff and reverb.
   Bar-level controls are taken at bar lines so the pulse holds. It also
   sends movement notes while its `movement urge` is above the floor (in
   its key; the next after this one ends and at least `movementGapMs`), and
   its state 4 times a second (`/battery/state`). Its inputs: from
   `ChannelMeasurer`, each channel measurement on that battery alone, the
   same minus the other batteries' average, the board's activity, and the
   fading spike strength and confidence; then, from `played-notes.ts`, what
   it has just played (`PLAYED_INPUTS`: health as one 0-1 across the zones,
   since last note, since last accent, last note height and loudness, notes
   lately), so it can phrase. The delta blends in beside it (see `delta`
   above), and a battery pulled into a leader's delta is handed to the
   composer as `follows` (the leader's id and the pull): it borrows mostly
   from the leader and drifts to its tempo, as far as it is pulled;
   unpulled, the composer plays exactly as without the delta. Training from
   recordings sees the played inputs as
   "nothing played yet" (a recording holds no notes); situations set them. One measurement counts runs: small
   jumps in quick succession (10 s), beside the same count over a minute. Each battery is scaled against its own past, so
   offsets between batteries (the `b` channels sit ~10 mV higher) do not
   matter.
3. The choir (all the batteries together): one choir model: `/standing-wave-machine/choir <6 numbers>`. Inputs:
   each measurement's average across batteries, how far the batteries
   differ (standard deviation), the same for `choirMeasurements` (slow
   health), and the average spike strength and confidence; the delta blends
   in beside it.

A broken battery (sending nothing) is filled in or left out as
`brokenBatteries` says; filled in, its outputs mean nothing until it sends
again.

**Training plan** (a JSON file, e.g. `data/training/rapidlib/example-plan.json`):
`lessonsPerSecond` (default 1) and `recordings`, each a CSV `file` with
`stretches`: `{ "from": "m:ss", "to": "m:ss", "choirOutputs": [6 numbers 0-1] }`
for the choir model and/or `"channel": "ch4", "batteryOutputs": [13 numbers]`
or `{ "tempo": 0.2, ... }` by name (the rest at rest) for the battery model (channel names as in the recording's header and its
`# ch1=/sw/001 ...` comment). Times count from the recording's first row.
Several recordings may be combined.

A plan may also (or only) hold `situations`: described moments, written
from educated presumptions, including ones not yet recorded. Each sets
inputs by name (`"battery": { "spike strength": 0.8, "stirred up now": 0.1 }`
with `batteryOutputs`, by name or as a full list, and/or `"choir": {...}` with `choirOutputs`); inputs not
named stay at rest (0; `drifting` 0.5 = steady). Values -1..1 (`vs others`
and `difference` can be negative). Names: each channel measurement's
`name` in config, `<name> vs others`, `board activity`, `spike strength`,
`spike confidence`, then `PLAYED_INPUTS`; for the choir, `<name> average`, `<name> difference`,
`spike strength`, `spike confidence`. A misspelt name is refused with the
list of names. Each situation adds `weight` (default 10) identical lessons.
The plan's `delta` list holds situations for the delta's own models, in the
same shape but naming only its inputs (`rogue`, `leader rogue`, `pull`;
`lead strength`, `leaders apart`, `current`, `delta`).
`data/training/rapidlib/situations-plan.json` starts with stretches of two
real recordings (one lesson every 20 s, each stretch at least 30 min in and
away from stand-in spells; the recordings are in git, so any clone can
train), then holds the situations (the
choir's slow-health situations last: an ordinary moment at the short-term
values a run actually measures, then falling, rising, dying, frail,
recovering, dense, flooding, drowned, drifting apart), with the
output meanings (battery: the composer's controls and urges; choir: unity,
density, energy, register, tension, space). The scaled measurements sit
around 0.4 in an ordinary moment (each is scaled against its battery's own
range), not at 0, so the plan anchors "an ordinary moment" there; without
that the small networks swing to 0 or 1 on everyday input. Renaming a measurement changes
the inputs' description, so lessons must be retrained (`npm run train`).

`npm run train -- <plan.json>` runs
each recording through `ChannelMeasurer` at full speed (fresh per
recording), takes lessons through each stretch, trains each model that has
lessons, prints how closely each stretch is reproduced, and saves to the
`lessons` files (a model with no lessons in the plan keeps its file). It
warns when a stretch starts before the inputs have settled (the longest
window, memory or scaling range, or the spike threshold memory); such
lessons do not mean what they will mean live. With `--if-needed` it trains
only when `whyTrain` gives a reason: a lessons file missing, older than
the plan, or made for other inputs (`RapidLibEngine.fits`, which checks
without training). `npm run installation` runs `repair`, then
`train --if-needed`, then the run, each after the last whatever it did, so
the Pi needs only a pull and a restart; training takes minutes there.

`run-rapidlib.ts` loads both files at start (stopping with a hint to run
`npm run train` if one is missing or does not fit) and runs: signal ->
ChannelMeasurer (spike events sent at once) -> each send tick, the channel
model on every battery and the choir model on the whole, in-process -> log
-> the output. Each session-log line holds the group's inputs and, as
`outputs`, the choir's outputs followed by every battery's.

### River learning (designed, not built)

`docs/river-learning.md` is the design for the next stage: the models keep
learning from the installation's own data, each day building on the lessons
the days before left, following how rivers change (balance, a threshold of
motion, erosion and deposition, succession on the banks, delta lobes and
avulsion, floods). Decided so far, to hold to when building it:

- Everything that sets how fast and how easily the river changes is a
  setting (`river` in config.ts); leaving it out keeps today's behaviour
  exactly, as with the delta.
- A new lesson's outputs come from a configurable blend of what the
  installation played then (session logs) and the nearest described
  situation; marking moments by ear may come later.
- The cycle is a command over data not yet named in any layer; not every
  day produces lessons. The existing recordings become the first layers.
- Each day's change is committed to git so it can be rolled back, and a
  flood can reset the river to a chosen day. Leaning toward committing a
  small readable layer per day rather than whole lessons files (open). The
  layer format is designed as a public shape (the basis of an API).
- A nightly pipeline on the Pi (repair, cycle, train, check, commit, push)
  commits nothing unless every step passes; development computers pull `main`.
- Described situations are bedrock: never eroded except by a chosen flood.
- New behaviour around solos lands in the delta's models first and is
  absorbed into the main models only if it lasts.
- Built as tickets R1-R7, each a set of scenarios that become requirement
  tests: layers; the cycle; the first layers; the pipeline; erosion and
  succession; the delta's lobes; floods. "River learning" is a working
  name (candidates in the design).

Do not start any ticket until the design's prerequisites (P1-P7: the
name, what is committed, the layer format, the remote, the placeholder
recordings, measuring unusualness, lesson weight) are resolved and recorded
under its Decided section. Flag them, don't guess.

### trainer/ (not started; may not be needed)

The original plan was a local page (Vite, plain TypeScript) with sliders
and Record / Train / Run buttons for recording RapidLib lessons by ear.
Training plans (recording stretches and described situations) now cover
training from files; build the page only if training by ear while
listening turns out to be needed.

### audio/standing-wave-machine.scd (SuperCollider stand-in)

A stand-in for whatever listens to the output (the real one is a Max patch
on another machine, later on the same Pi). It exists for testing and demos:
run it instead of the real listener to hear that the whole chain works. The
Node code knows nothing about it; it listens where any patch would, on the
port and address set in `output` in `src/config.ts` (1234, `/standing-wave-machine/choir`),
copied at the top of the patch. Keep the two in step by hand. It hears the
output only on the machine `output.host` names, or with a broadcast host.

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
- `run.sh` is a POSIX shell script (macOS, Linux, the Pi; on Windows under
  WSL or Git Bash). On plain Windows the README gives the `sclang.exe`
  command it runs, without the Ctrl-C handling.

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

**Parameters.** Listens for `/standing-wave-machine/choir` with 6 numbers, 0-127 (read as 0-1). Slot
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

It plays only the whole-sculpture layer (`/standing-wave-machine/choir`, 6 numbers);
RapidLib's battery and spike layers are for Max and are ignored here. What
the 6 numbers control is decided here (the proposed meanings in training
plans are for Max). Reassigning a slot does not break a trained mapping, but the
output values in its lessons were chosen by ear for the old control. Revisit
the lessons for that slot (RapidLib retrains itself on load) if the new
control should respond deliberately.

**Reporting.** Every 5 s, print how many `/standing-wave-machine/choir` arrived, or warn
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
- Cross-platform: the program runs on macOS, Linux (the Pi) and Windows.
  Use Node's `path` and `fs`, never shell commands, in TypeScript; when the
  docs give a command that differs by system, give each system's version.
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
  named entry script (`run-rapidlib.ts`) that wires its parts in readable,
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
- Before every commit, check the change against both guides and update
  them in the same commit:
  - `README.md` (for people using the program): what goes in or comes out
    (ports, addresses, message values and their order, battery ids, npm
    scripts, the training command) and "Where to find things"; if a new
    kind of question now has an answer somewhere, add it there.
  - `CLAUDE.md` (for whoever changes the code): the file layout, each
    module's section, settings, design decisions and open questions. Remove
    what no longer exists rather than marking it as past; git holds the
    history.

## Testing (Vitest)

Test what is deterministic:

- simulator output ranges, channel count, propagation delay (seeded)
- measurement maths against synthetic inputs with known answers (flat, ramp,
  spike train)
- OSC message shape: address, length, all floats
- engine round trip (RapidLib): add lessons, save, load into a fresh
  engine, same predictions for the same inputs (within tolerance)
- lessons JSON schema validation (RapidLib)
- the entry scripts end to end (`entry-scripts.requirements.test.ts`): train
  from a plan, replay a recording through run-rapidlib to the end (all three
  layers and the log), record live messages to a CSV that replays. Each
  script exports a function that is handed its settings (`trainFromPlan`,
  `startRapidLibRun`, `startRecording`); only its command-line `main`
  loads the config.

Do NOT write tests for the trained mapping;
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
the loaded config. `test-fixtures/slow-measurements.ts` holds the
measurement settings the known answers were worked out for (test data, not
config); `test-fixtures/hand-driven-source.ts` is a fake signal source. A bad
configuration is caught at start-up instead: the program stops and names the
setting.

## Open questions (flag, don't guess)

- The website (`website/architecture/README.md`): approach, audience,
  sound, hosting, and how its tooling sits beside this flat package are
  open; record decisions there, not here.

- River learning (`docs/river-learning.md`) waits on its prerequisites
  P1-P7, listed in the design.

- Recordings before 22 Nov 2026 ~03:00 hold the boards' placeholder signal
  (a 550, b 560, c 570, d 580 mV on every board), not batteries; the
  simulator's numbers copy it. It stays valid training material (a battery
  could behave so), but real data comes first. Since then 001 and 004 move
  on their own while eight channels (002, 003, 005) sit at ~280 mV moving
  in step: whether those eight are live cells is for the hardware's maker.
  Either way the music responds (the river and its leaders).
- The Pi has no clock battery: after a power cut, recordings are named with
  the time it was switched off, and the clock jumps forward mid-recording.

- The sensing method (biopotential vs conductance), electrode count, and
  whether it's 1 pot or several, are being decided by someone else. Keep N
  channels configurable.
- Whether the sound follows signal time (hours) or exaggerates faster
  components is an artistic decision for the lead artist.
- The first ~30 minutes of every run sound busy: until the measurements'
  30-minute scaling ranges fill, every battery reads as stirred up (0.8-1).
  Shorter ranges, or holding the controls at rest until settled, would fix
  it; which (if either) is the artist's call.
- Whether separately-potted batteries are distinguishable from each other,
  or just noisier copies of the same pattern, is unverified. The first
  recordings show them statistically alike.
- The gallery archives each installation run: `npm run installation` (live
  with `--record`) writes the battery data (`data/recordings/`) and the ML
  output, every tick and every note sent (`data/sessions/`). Both stay on
  the machine (several hundred MB a day while it runs). The performance
  installation has finished (Dec 2026) and no new recordings are expected
  for the foreseeable future: `data/recordings/` (~400 MB) is not growing,
  so do not plan around it growing. They were copied to a
  development computer by hand (`rsync` or `scp`, then `npm run repair`;
  README "Getting the data off the Pi"); how they reach the gallery's own archive is not decided yet.

## npm scripts


| script                 | runs                                             |
| ---------------------- | ------------------------------------------------ |
| `installation`         | the installation: `repair`, `train --if-needed` (only when the lessons are missing, older than the plan or made for other inputs), then live, recording the battery data; the session log holds the ML output |
| `repair`               | cuts recordings and session logs a power cut damaged back to their last whole line |
| `record`               | records the live boards to CSV (`--out <file>`)  |
| `dev:rapidlib:sim`     | `run-rapidlib.ts` against the simulator          |
| `dev:rapidlib:replay`  | `run-rapidlib.ts` against a CSV file (`--file`)  |
| `dev:rapidlib:live`    | `run-rapidlib.ts` against the live boards        |
| `train`                | trains RapidLib from a plan (`-- <plan.json>`)   |
| `to-midi`              | a session log as a MIDI file (`-- [session.jsonl] [--out file.mid]`; default the latest) |
| `smoke:rapidlib`       | the RapidLib smoke test, run standalone          |
| `test`                 | Vitest, all tests                                |
| `typecheck`            | `tsc --noEmit`                                   |
| `audio`                | `audio/run.sh`: standing-wave-machine.scd listening on the output |
| `audio:test`           | `audio/run.sh test`: sweeps every control        |
| `mock:data`            | writes data/mock/mock-train.csv and mock-test.csv |
| `mock:choir`           | writes data/mock/choir-<situation>.csv: slow health mocks for the choir |

`run-rapidlib.ts` takes `--mode sim`, `--mode replay --file
<csv>` or `--mode live`, plus `--speed <n>` (time compression, default 1)
in sim and replay, and `--record` in live mode: it
saves what it hears to the same CSV `npm run record` writes
(`data/recordings/<start time>.csv`), since only one program can hold the
boards' port: `npm run dev:rapidlib:live -- --record`.
Shared parts live in `config.ts` (loadConfig), `run-options.ts` (flags,
signal source) and `measurements/measurement-stream.ts` (sends the latest
measurements sendRateHz times a second, however slowly readings arrive).
`dev:rapidlib:sim` runs at `--speed 60`; pass extra flags after `--`, e.g.
`npm run dev:rapidlib:replay -- --file data/examples/battery-example.csv --speed 60`.
