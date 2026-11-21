# Standing Wave Machine

Microbial fuel cells ("batteries"), in several pots, are read by LilyGo
boards. This program listens to the boards, measures the signal, runs it
through small learning models (RapidLib), one for each battery's voice and
one for the **chorus** (all the batteries together), and sends numbers over OSC to
whatever makes the sound: a Max/RNBO patch, or `audio/standing-wave-machine.scd` as a stand-in.

This page says what goes in, what comes out, what each number is, and where
to look for more. `CLAUDE.md` holds the full design and the coding rules.
Keep this page true: every commit is checked against it (see `CLAUDE.md`).

## Quick start

Needs Node 24 or later.

```
npm ci
npm test                                  # everything should pass
npm run train -- data/training/rapidlib/situations-plan.json   # once, and after any plan change
npm run dev:rapidlib:sim                  # no hardware: simulated batteries, 60x speed
npm run dev:rapidlib:live                 # the real boards
npm run dev:rapidlib:live -- --record     # the same, also saving a recording
npm run dev:rapidlib:replay -- --file data/recordings/<file>.csv
```

At start-up it prints where it is listening and where it is sending, and
then a status line every second.

## How to read OSC messages

An OSC message is an **address** (e.g. `/standing-wave-machine/battery`) followed by a list of
**values with no names**. Which value is which is decided only by its
position, so the tables below are the only "keys" there are. In Max,
`[unpack]` gives you the values in this order.

## What it listens for (input)

OSC over UDP on port **9000** (all network interfaces). Each board channel
sends on its own address:

| Address | Values | When |
| --- | --- | --- |
| `<channel>/mv` | 1. voltage in millivolts (~550) | every reading, ~5-6 a second |
| `<channel>/act` | 1. the board's own activity, 0-1 | with readings |
| `<channel>/spike` | 1. the int 1 | when the board detects a spike |

`<channel>` is one of the `lilygoBatteryId`s in `liveInput.channels` in
`src/config.ts`, e.g. `/sw/002a`. A channel that sends nothing for 5 s is
reported by name and filled in or left out (`brokenBatteries`, same file).
Messages from addresses not in the list are reported once each.

## What it sends (output)

OSC over UDP to `output.host`:`output.port` in `src/config.ts`: by default
broadcast to every machine on the network (`255.255.255.255`) on port
**7400**. Every value is a float.

| Address | Values, in order | When |
| --- | --- | --- |
| `/standing-wave-machine/chorus` | 1-6. the chorus (all batteries together), 0-1 each | 20 times a second |
| `/standing-wave-machine/battery` | 1. battery id; 2-4. that battery's voice, 0-1 each | 20 times a second, one message per battery |
| `/standing-wave-machine/spike` | 1. battery id; 2. strength, 0-1; 3. confidence, 0.5 or 1 | when a spike happens |

### Battery ids

Each battery is sent with the **`oscId`** set beside its board channel
(`lilygoBatteryId`) in `liveInput.channels` in `src/config.ts`. The ids are
board number × 10 + channel (a = 1, b = 2, ...):

| Board channel | `001a` | `001b` | `002a` | `002b` | `003a` | `003b` | `004a` | `004b` | `005a` | `005b` | `005c` | `005d` |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Id | 11 | 12 | 21 | 22 | 31 | 32 | 41 | 42 | 51 | 52 | 53 | 54 |

- An id belongs to its board channel, not to a position: adding,
  removing or reordering channels changes no other battery's id.
  `checkConfig` refuses an id used twice.
- Channels that aren't sending yet keep their id. With `brokenBatteries:
  "fillIn"` they still send `/standing-wave-machine/battery` (filled-in values that mean
  nothing); with `"leaveOut"` they send nothing.
- In a replay, the recording's first comment line (`# ch1=/sw/001a ...`,
  written by `npm run record`) names each column's board channel, and that
  gives the id. A column with no name, or a board channel not in the list,
  is sent as its column number (1, 2, ...); so is the simulator.
- Ids are numbers because RNBO only takes numbers (OSC itself can carry
  text).
- The id is looked up in `batteryIds` in `src/run-rapidlib.ts`.

### What the values mean

The code does not give the learned values a meaning. **They mean what the
training examples taught.** The proposed meanings are in the
`outputMeanings` block of `data/training/rapidlib/situations-plan.json`:

| Message | Values |
| --- | --- |
| `/standing-wave-machine/battery` 2-4 | presence, tension, motion |
| `/standing-wave-machine/chorus` 1-6 | unity, density, energy, register, tension, space |

Each situation in that file describes a moment (e.g. "a strong confirmed spike
in a calm battery") and the numbers it should produce. To change a meaning,
change those examples and retrain (below). The sound patch decides what each
value actually controls.

Spikes are a rule, not learned: strength is how big the jump was (in
standard deviations above the battery's normal; settings in `spikes` in
`src/config.ts`). Confidence is 1 when both the board and this program saw
the spike within a second, 0.5 when only one did.

### Changing the output

- **Port, host or addresses:** `output` in `src/config.ts`.
- **How many values per message:** `outputCount` (6) and
  `channelOutputCount` (3) in `src/config.ts`. That changes what the training
  plan must give, so the plan and the examples change too.
- **Names instead of positions** would need a code change (e.g. one address
  per value, like `/standing-wave-machine/battery/21/presence`); nothing does that today.

### Receiving it

- **Max:** `[udpreceive 7400]` → `[route /standing-wave-machine/chorus /standing-wave-machine/battery /standing-wave-machine/spike]` → `[unpack]`.
- **To check data arrives:** `nc -ul 7400` (Mac/Linux, raw bytes) or
  `oscdump 7400` (from liblo, readable). On the Pi, `python3` is installed.
  Only one program per machine can listen on a port.
- **RNBO on the Pi:** point `output` in `src/config.ts` at the RNBO runner's
  port and inport addresses (`/rnbo/inst/0/messages/in/<inport>`; check the
  RNBO docs for the port). That is a settings change, no code.

## What a run writes

- `data/sessions/<start time>.jsonl`: the session log. The first line names
  every value; each line after it is one send: `timestamp`,
  `simulatedTimeMs`, `measurements` (the chorus model's inputs) and `outputs`
  (the chorus's, then each battery's in battery order). In the code and the
  log the chorus is called the "group" (`group output 1`, `group-examples.json`). A left-out battery
  logs -1.
- `data/recordings/<start time>.csv` (with `--record`, or `npm run record`):
  what the boards sent, replayable with `dev:rapidlib:replay`.

## Training

The models only change when you retrain; a live run never learns.

```
npm run train -- data/training/rapidlib/situations-plan.json
```

A plan holds `situations` (described moments, inputs set by name) and/or
`recordings` (stretches of a CSV with the outputs they should give). Training
writes `data/training/rapidlib/group-examples.json` and
`channel-examples.json`, which the run loads at start. The plan format is in
the "Training plan" section of `CLAUDE.md`.

## Where to find things

| Question | Look in |
| --- | --- |
| Every setting: ports, addresses, channels, rates | `src/config.ts` (`SETTINGS`; each one has a comment) |
| Which board channel is which battery id | `liveInput.channels` in `src/config.ts` (`lilygoBatteryId` → `oscId`) |
| How a battery's id is chosen (live, replay, simulator) | `batteryIds` in `src/run-rapidlib.ts` |
| What the output values mean | `outputMeanings` and `situations` in `data/training/rapidlib/situations-plan.json` |
| What each battery is measured by (the models' inputs) | `channelMeasurements` in `src/config.ts` |
| The full list of input names a plan can use | `channelInputs`/`groupInputs` in `src/measurements/channel-measurer.ts`; `npm run train` lists them if one is misspelt |
| How spikes are detected, sized and confirmed | `spikes` in `src/config.ts`; `src/measurements/channel-measurer.ts` |
| What happens to a battery that stops sending | `brokenBatteries` in `src/config.ts`; `src/signal/osc-source.ts` |
| How the boards' messages are read | `src/signal/osc-source.ts` (`readBoardMessage`) |
| How the program is wired together | `src/run-rapidlib.ts` (commented steps) |
| How training works | `src/train.ts` (command), `src/training.ts` (plan → examples) |
| Why a setting is refused at start-up | `checkConfig` in `src/config.ts`; the error names the setting |
| The CSV recording format | `src/signal/csv.ts` |
| What the program must do, in plain words | `src/**/*.requirements.test.ts` |
| What happened in a run | `data/sessions/<start time>.jsonl` (first line names the values) |
| The SuperCollider stand-in and its controls | `audio/standing-wave-machine.scd` (table near the top) |
| How the simulator imitates the batteries | the constants at the top of `src/signal/simulator.ts` |
| The signal, design decisions, open questions | `CLAUDE.md` |

Every source file starts with a short comment saying what it does and what it
must not do; read that first.
