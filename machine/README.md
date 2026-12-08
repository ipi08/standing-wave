# Standing Wave Machine

Microbial fuel cells ("batteries"), in several pots, are read by LilyGo
boards. This program listens to the boards, measures the signal, runs it
through small learning models (RapidLib), one for each battery's voice and
one for the **choir** (all the batteries together), and sends numbers over OSC to
whatever makes the sound: a Max/RNBO patch, or `audio/standing-wave-machine.scd` as a stand-in.

This page says what goes in, what comes out, what each number is, and where
to look for more. `CLAUDE.md` holds the full design and the coding rules.
Keep this page true: every commit is checked against it (see `CLAUDE.md`).

## Quick start

Needs Node 24 or later. Works on macOS, Linux and Windows; the commands
below are the same in Terminal (macOS), a Linux shell, or PowerShell
(Windows). Where a step differs by system, this README gives each one. Two
scripts need a Unix shell and so do not run from plain Windows PowerShell:
`npm run installation` (meant for the Pi; on Windows run its three steps
one after another: `npm run repair`, `npm run train -- data/training/rapidlib/situations-plan.json --if-needed`,
`npm run dev:rapidlib:live -- --record`) and `npm run audio` (see
"Receiving it"). Both run under WSL or Git Bash.

```
npm ci
npm test                                  # everything should pass
npm run train -- data/training/rapidlib/situations-plan.json   # once, and after any plan change
npm run dev:rapidlib:sim                  # no hardware: simulated batteries, 60x speed
npm run dev:rapidlib:live                 # the real boards
npm run dev:rapidlib:live -- --record     # the same, also saving a recording
npm run dev:rapidlib:replay -- --file data/recordings/<file>.csv   # a recording, no boards needed
npm run installation                      # the installation: repairs, trains if needed, then live and recording (below)
npm run repair                            # cut recordings and session logs damaged by a power cut back to their last whole line
```

At start-up it prints where it is listening and where it is sending, and
then a status line every second: the signal time, `choir` and its 6 values,
then each battery's id and its 14 model outputs (the composer's 12
controls, then the movement urge and the spike urge). The simulator makes
one battery per entry in `liveInput.channels`.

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
**127.0.0.1**, the RNBO runner on the same machine (the program runs on the
Pi), on its OSC port **1234**. To run the program on another computer and
still reach RNBO, set the Pi's address (see "Finding the Pi's address"); set
`255.255.255.255` to broadcast to every machine on the network (e.g. for
the SuperCollider stand-in or Max on another computer).

| Address | Values, in order | When |
| --- | --- | --- |
| `/standing-wave-machine/battery/state` | id, voltage (mV), zone (0 dying, 1 healthy, 2 dense, 3 drowned), position in the zone (0-1), movement (0-1), board activity (0-1). Plain numbers, not a note | 4 times a second, one per battery |
| `/standing-wave-machine/battery/health` | a note (below): its health pattern | on the pattern's beats (events) |
| `/standing-wave-machine/battery/movement` | a note (below): its movement | when its model's movement urge is above 0.2, at most one a second per battery; nothing when the urge is low |
| `/standing-wave-machine/spike` | a note (below): the spike | at a spike, if its battery's model wants an accent (spike urge above 0.2); otherwise nothing |
| `/standing-wave-machine/choir` | 1-6. the choir (all batteries together), whole numbers 0-127, gliding to each new value over `output.choirGlideMs` (3 s) | 20 times a second |

**Every note is the same seven numbers:**

| Position | Value | Range |
| --- | --- | --- |
| 1 | battery id | whole number, e.g. 21 (below) |
| 2 | note | whole number 0-127 |
| 3 | velocity | whole number 0-127 |
| 4 | duration | milliseconds; the listener schedules the note-off |
| 5 | resonance (CC 71) | whole number 0-127 |
| 6 | cutoff (CC 74) | whole number 0-127 |
| 7 | reverb (CC 91) | whole number 0-127 |

In RNBO: `[unpack i i i f i i i]`. Every value travels as an OSC float
(RNBO's numbers are floats inside anyway); the whole-number ones hold whole
numbers. **Everything sent to RNBO is 0-127** (except the battery id and
the duration in ms): the models think in 0-1, and `toMidi` in `src/notes.ts`
turns that into 0-127 as it is sent. The session log keeps the models' 0-1.

**Where the notes come from:**

- **Health** is composed (`src/composition.ts`, settings in `composition`
  in `src/config.ts`). Each battery plays an 8-step pattern over 4 octaves
  of the key (`composition.octaves`), centred in the note range. The rules keep
  the music coherent (key, scale, step grid, bar lines); **the battery
  model decides its shape** through its controls (below):
  - **One key for all healthy batteries.** Its mode follows their average
    health: lower is more minor (Phrygian, Aeolian), higher more major
    (Mixolydian, Ionian); dense (0.8-1 V) is Lydian. A dying battery (below
    0.2 V) plays Locrian, then diminished; a drowned one (above 1 V) whole
    tone. Both keep the shared root.
  - **Tempo:** health sets the range (dying 40-60 BPM, healthy 60-100,
    dense 100-130, drowned 130-180); the model's `tempo` picks within it.
    Tempo, `change`, `borrowing`, `density` and `direction` are taken at
    each bar line, so the pulse holds through a bar.
  - **The key moves** as restless as the batteries' average `key moving`:
    by a semitone above 0.5 (sharp, dissonant), by a fifth below.
  - **Patterns evolve:** after each bar some steps change (`change`); a
    changing step borrows the same step from a sibling battery (as often
    as `borrowing`) or moves one degree (up as often as `direction`).
  - **The delta in the river** (`src/delta.ts`, settings `delta` in
    `src/config.ts`): the batteries moving together are the river. A
    battery straying from it far beyond its own usual becomes a leader (a
    solo). Batteries close to it in voltage and moving its way are pulled
    in and join it, sooner for a stronger leader, or are captured as it
    passes them. A battery pulled in borrows its steps mostly from the
    leader and drifts to its tempo, as far as it is pulled. Deltas wash away
    unless renewed, faster when the batteries all move strongly together.
    It is conservative: on 4 hours of real recording, two brief gentle
    solos. A battery that is not sending never leads. It is an **optional
    layer**: its own two models suggest what a solo, a rhythm section or a
    joining battery sounds like, and that is blended into the main models'
    outputs only as strongly as the delta is active. While nothing leads,
    pulls or flows, the music is exactly the main models'. Leave `delta` out
    of the settings and none of it runs; the main models and their lessons
    are the same either way. Nothing sent to Max changes.
  - **`density`** is how many steps sound, the weakest beats dropping out
    first; low density and a long `duration` (up to 4 steps) make a drone.
  - Every note carries the model's `velocity`, `resonance`, `cutoff` and
    `reverb`.
- **Movement and spike notes are the model's decision, not a timer.**
  Its `movement urge` and `spike urge` (0-1) say whether to play; at or
  below `notes.urgeFloor` (0.2) nothing is sent, so a quiet battery stays
  silent.
  - **Movement:** while the urge is above the floor, a note in the
    battery's key, its height and velocity from the urge; the next waits
    until this one ends, and at least `notes.movementGapMs` (1 s). The
    model hears its own last notes, so it learns to leave space.
  - **Spike:** at each spike the model hears it (its strength and
    confidence) and its battery's movement, and answers with its spike
    urge: an accent in a still battery, mostly nothing in a busy one. The
    note is in the battery's key, its height from the spike's strength,
    its velocity the urge.
- Movement and spike notes last from 150 ms to 4 s as the model's
  `duration` says (`notes.durationMs`), and carry its CCs.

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
  "fillIn"` they still send notes (from filled-in values that mean
  nothing); with `"leaveOut"` they send nothing.
- In a replay, the recording's first comment line (`# ch1=/sw/001a ...`,
  written by `npm run record`) names each column's board channel, and that
  gives the id. A column with no name, or a board channel not in the list,
  takes the id at its position in the list (column 1 the first id, ...);
  so does the simulator. Columns past the end of the list are sent as
  their column number.
- Ids are numbers because RNBO only takes numbers (OSC itself can carry
  text).
- The id is looked up in `batteryIds` in `src/run-rapidlib.ts`.

### What the values mean

The choir's six values mean what the training lessons taught. The
battery model's outputs are the composer's controls, so the code reads
them by name; **how they respond to the batteries is what the lessons
taught.** Both lists are in the `outputMeanings` block of
`data/training/rapidlib/situations-plan.json`:

| Message | Values |
| --- | --- |
| the battery model (13 outputs, by name) | the composer's controls: tempo, change, borrowing, density, direction, key moving, velocity, duration, resonance, cutoff, reverb; then movement urge, spike urge |
| `/standing-wave-machine/choir` 1-6 | unity, density, energy, register, tension, space |

Each situation in that file describes a moment (e.g. "deadlock: dense and
still", "dying: slow, sparse, falling") and the numbers it should produce.
The battery model also hears what its battery just played (its health, time
since its last note and accent, how high and loud that note was, how many
notes lately; `src/played-notes.ts`), so it can phrase. The delta has two
models of its own, which hear only the delta: for each battery how rogue it
is (`rogue`), how rogue the strongest other battery is (`leader rogue`) and
how far it has joined a leader (`pull`); for the choir `lead strength`,
`leaders apart`, `current` and `delta`. They learn from the plan's `delta`
situations (a soloist, a rhythm section, joining, two leaders pulling apart,
the river in flood), saved as `delta-battery.json` and `delta-choir.json`
beside the main lessons. To change a meaning,
change those lessons and retrain (below). The sound patch decides what each
value actually controls.

Spike detection is a rule, not learned (whether a spike becomes a note is
the model's): a spike's strength is how big the jump was (in
standard deviations above the battery's normal; settings in `spikes` in
`src/config.ts`). Confidence is 1 when both the board and this program saw
the spike within a second, 0.5 when only one did.

### Changing the output

- **Port, host or addresses:** `output` in `src/config.ts`.
- **Note range, the urge floor, the gap between movement notes, their lengths:**
  `notes` in `src/config.ts`; the rules in `src/notes.ts`.
- **Health zones, how many octaves the health patterns span, the ranges the
  controls move in (tempo, changes per bar, key changes per minute, note
  length):** `composition` in `src/config.ts`;
  the composer in `src/composition.ts`.
- **How the music responds to the batteries:** the battery situations in
  `situations-plan.json`; retrain.
- **How many values per message:** `outputCount` (6) in `src/config.ts`
  for the choir. That changes what the training plan must give, so the plan
  and the lessons change too. The battery model's outputs are the
  composer's controls (`VOICE_CONTROLS` in `src/composition.ts`) and the
  urges (`URGES` in `src/notes.ts`).
- **Names instead of positions** would need a code change (e.g. one address
  per value, like `/standing-wave-machine/battery/21/health/velocity`); nothing does that today.

### Receiving it

- **Max:** `[udpreceive 1234]` (with `output.host` set to that machine, or broadcast) → `[route /standing-wave-machine/battery/state /standing-wave-machine/battery/health /standing-wave-machine/battery/movement /standing-wave-machine/spike /standing-wave-machine/choir]` → `[unpack]`.
- **A ready patch:** `max/standing-wave-machine.maxpat` (`udpreceive 1234`
  → an `rnbo~` with one inport per address → `midiout`). Inside the
  `rnbo~` each layer is a subpatcher (`[p health]`, `[p movement]`,
  `[p spike]`, `[p state]`, `[p choir]`; double-click to open), fed by its
  inport and its gain. Each battery's health notes play on its own MIDI
  channel (11 → 1, 12 → 2, 21 → 3 … 54 → 12); every movement note on
  channel 13 and every spike note on 14, so a synth can tell the layers
  apart; all at their sent pitch, velocity and length with CC 71/74/91;
  state as CC 102-104; the choir as CC 20-25 on channel 16. That is the
  same layout `npm run to-midi` writes, so the
  patch and a session's MIDI file can be compared on one synth. Gains
  `health_gain`, `movement_gain`, `spike_gain`, `choir_gain` scale
  velocity (0 silences a layer). Test-message boxes send one of each in
  the current format.
- **Two synths that play that MIDI:** `max/granular-synth.maxpat` (grains
  of a cello sample, or of the mic with Record on) and
  `max/additive-synth.maxpat`, built from Cycling '74's Synth Building
  Blocks (that package must be installed). Point the main patch's
  `midiout` and the synth's MIDI input menu at the same virtual MIDI port:
  on macOS the IAC Driver (Audio MIDI Setup → MIDI Studio → IAC Driver →
  "Device is online"; then IAC Driver Bus 1), on Windows a loopMIDI port
  (free, from Tobias Erichsen). Max runs on macOS and Windows only; on
  Linux, hear the output with the SuperCollider stand-in or a session's
  MIDI file (below). `max/swm-synth-control.js`, in both, decides what each
  layer does:
  - **health** notes (channels 1-12) are what sound (12 voices);
  - **movement** notes (13) open an octave range, like an arpeggiator's:
    the louder the movement note, the wider (1 to 4 octaves), and each
    health note sounds an octave above the last, wrapping at the top. When
    movement stops the range closes by an octave every 2 s;
  - **spike** notes (14), each note's CC 71/74/91 and the choir's CC 20-25
    (16) turn the synth's dials: granular: resonance → sustain, cutoff →
    grain size (brighter = shorter), reverb → release, choir energy →
    attack, choir density → decay, spike height → where in the sample the
    grains play; additive: resonance → partials decay, cutoff → number of
    partials, reverb → reverb, choir energy → attack, space → predelay,
    tension → damping, spike loudness → balance (back when the spike ends).
  Change which source turns which dial in the table at the top of the
  `.js` file. The additive patch's own step sequencer still works; leave it
  off to hear only the batteries.
- **To check data arrives:** on macOS or Linux, `nc -ul 1234` (raw
  bytes) or `oscdump 1234` (from liblo: `brew install liblo` on macOS,
  `sudo apt install liblo-tools` on Debian/Ubuntu and the Pi; readable). On
  any system, including Windows, Protokol (free, from hexler) shows OSC
  messages arriving on a port. Only one program per machine can listen on a
  port.
- **The SuperCollider stand-in** (`npm run audio`; `npm run audio:test`
  sweeps every control): needs SuperCollider installed. On macOS and Linux
  `audio/run.sh` finds `sclang` on the PATH (or, on macOS, inside
  SuperCollider.app). On Windows, run it from the project folder in
  PowerShell with the full path to `sclang.exe` in SuperCollider's install
  folder, e.g.
  `& "C:\Program Files\SuperCollider-3.13.0\sclang.exe" -D -l audio\sclang_conf.yaml audio\standing-wave-machine.scd`
  (add `test` for the sweep). Ctrl-C there stops `sclang` but can leave its
  audio server running: end `scsynth.exe` in Task Manager.
- **RNBO on the Pi:** name each inport after its address, e.g.
  `[inport /standing-wave-machine/battery/health]`, and turn on "Port To
  OSC" in the Pi's web interface (`http://<pi-address>:3000`), so the runner
  takes our addresses as they are. Otherwise inports live at
  `/rnbo/inst/0/messages/in/<name>`, and `output` in `src/config.ts` must
  use those addresses. `output` is set to this machine (127.0.0.1) on the
  runner's OSC port, 1234; use the Pi's address when the
  program runs on another computer.
- **Without the batteries:** replay a recording
  (`npm run dev:rapidlib:replay -- --file data/recordings/<file>.csv`, real
  time; `--speed 10` for ten times faster) or run the simulator
  (`npm run dev:rapidlib:sim`). Both send exactly what a live run sends.

## The Pi

The program runs on a Raspberry Pi, beside RNBO, so it sends to 127.0.0.1
and the Pi's copy needs no edits. You reach the Pi from your own computer
over the network.

**`<pi-address>`** in the commands below stands for your Pi's address: its
name followed by `.local` (e.g. `raspberrypi.local`, or whatever name it
was given when its SD card was made), or its number on the network (e.g.
`192.168.1.20`). Prefer the name: the number changes when the Pi moves to
another network (a studio, a gallery), the name does not. **`pi`** before
the `@` is the Pi's username, chosen when its card was made; the service
file below assumes `pi`.

#### Finding the Pi's address

1. **Try its name:** `ping <name>.local` (Ctrl-C stops it). If it answers,
   `<name>.local` is the address, and the number it prints is the Pi's
   number on this network. This works on macOS, on Windows 10 and later,
   and on Linux with Avahi (most desktop distributions include it;
   otherwise `sudo apt install avahi-daemon libnss-mdns`). The bare name,
   without `.local`, usually does not answer.
2. **If the name does not answer, list the devices on the network:**
   `arp -a` (macOS, Windows; `ip neigh` on Linux). A Raspberry Pi's
   hardware address starts with one of `2c:cf:67`, `d8:3a:dd`, `dc:a6:32`,
   `e4:5f:01` or `b8:27:eb` (Windows writes them with dashes: `2c-cf-67`).
   The list only holds devices your computer has talked to lately; ping
   the network's broadcast address first (e.g. `ping 192.168.1.255`) if
   the Pi is missing.
3. **Or ask the router:** its admin page (often `192.168.1.1` or the same
   first three numbers as your computer's address with `.1` at the end,
   in a browser) lists connected devices or DHCP clients by name.

Your computer's own address shows the network's first three numbers:
`ipconfig getifaddr en0` (macOS), `hostname -I` (Linux), `ipconfig`
(Windows).

- **Log in:** `ssh pi@<pi-address>` (Terminal on macOS and Linux;
  PowerShell on Windows 10 and later, which includes the OpenSSH client).
- **RNBO web interface:** `http://<pi-address>:3000` in a browser.
- **The project:** `~/standing-wave-machine`.
- **Send it new code:** from your computer, `git push pi main` (the `pi`
  git remote); then on the Pi, in `~/standing-wave-machine`:
  `git pull origin main`, `npm test`, and restart `npm run installation`
  (Ctrl-C stops it).
- **Set up the `pi` remote** (once per computer):
  `git remote add pi pi@<pi-address>:standing-wave-machine.git`, or, if it
  points at an old address,
  `git remote set-url pi pi@<pi-address>:standing-wave-machine.git`.
- **Settings on the Pi:** change them here and push, not on the Pi. An edit
  made on the Pi stops the next `git pull`; `git checkout -- <file>` drops it.

### Running it on the Pi

Only one program can hold the boards' port (9000), and every running copy
sends to the listener, so **stop any other live run** (on the Pi or on a
computer) before starting one here. A second copy fails at start with the
port taken.

There are two ways to keep it running after you log out. **tmux while
you're working on it; the systemd service for the installation.**

**tmux** keeps a terminal session going on the Pi after you disconnect.

```
sudo apt install -y tmux          # once
tmux new -s swm
cd ~/standing-wave-machine && npm run installation
```

- Leave it running: Ctrl-B, then D. You can close the terminal.
- Come back to it later: `ssh pi@<pi-address>`, then `tmux attach -t swm`.
  Ctrl-C stops the program.
- Good: you see the live status line and `ERROR:` lines as in your own
  terminal; stopping, changing something and starting again is easy.
- Bad: it does not start again after a reboot or power cut, nor after a
  crash, until someone logs in; and it is easy to forget it is there and
  start a second copy.

**The systemd service** starts the program when the Pi boots and restarts
it if it crashes, with no terminal. The service file is in this repo,
`pi/standing-wave-machine.service`. Install it once, on the Pi:

```
cd ~/standing-wave-machine
sudo cp pi/standing-wave-machine.service /etc/systemd/system/
sudo systemctl daemon-reload
```

It assumes user `pi`, the project in `~/standing-wave-machine` and npm at
`/usr/bin/npm` (`which npm` shows where yours is; edit the copy in
`/etc/systemd/system/` if they differ, then `daemon-reload` again).
Installing it and starting it at boot are separate steps:

| What | Command |
| --- | --- |
| Run it now, but not at boot (while testing) | `sudo systemctl start standing-wave-machine` |
| Stop it | `sudo systemctl stop standing-wave-machine` |
| Restart it (after `git pull`, retraining or editing `config.ts`; it does not pick up changes on its own) | `sudo systemctl restart standing-wave-machine` |
| Is it running? | `systemctl status standing-wave-machine` |
| Watch its output (Ctrl-C stops watching, not the program) | `journalctl -u standing-wave-machine -f` |
| Run it at every boot from now on (for the show) | `sudo systemctl enable --now standing-wave-machine` |
| Stop running it at boot | `sudo systemctl disable standing-wave-machine` |

While testing, use start and stop and leave it disabled: it keeps running
after you close the terminal, but after a reboot it stays off and port 9000
is free for running things by hand or in tmux. When testing is done,
enable it. In `journalctl` the status line looks less tidy than in a
terminal, but every `ERROR:` line is there.

**After every start, give it 30 minutes.** The measurements look back up
to 30 minutes, so until then every battery reads as stirred up and the
first half hour sounds busier than the installation will. Judge the sound
after that, at real speed (replays at `--speed 10` or more pile up spike
notes and sound busier than live).

### Setting up a Pi from scratch

For a new Pi, or a fresh SD card (Raspberry Pi OS, 64-bit). Every command
here runs on the Pi after you log in, except where it says "on your
computer".

1. **Find it and log in.** A new Pi is called `raspberrypi` unless it was
   named otherwise when the card was made (see "Finding the Pi's address"
   above), then `ssh pi@<pi-address>`. "Connection refused"
   means SSH is off: with a keyboard and screen on the Pi, turn it on in
   `sudo raspi-config` → Interface Options → SSH.
2. **Check it.** `uname -m` should print `aarch64` (64-bit). If `node -v`
   prints v24 or higher, skip the next step.
3. **Install Node 24** (the Pi needs the internet once for this and for
   step 5):
   ```
   curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
   sudo apt install -y nodejs git
   ```
   This puts npm at `/usr/bin/npm`, where the service expects it.
4. **Give it the code.** On the Pi, make an empty repository to push to:
   `git init --bare ~/standing-wave-machine.git`. On your computer, in this
   project's folder:
   `git remote add pi pi@<pi-address>:standing-wave-machine.git`
   (or `set-url` if `pi` exists), then `git push pi main`. Back on the Pi:
   `git clone ~/standing-wave-machine.git ~/standing-wave-machine`. From
   then on, new code goes as "Send it new code" above says.
5. **Install its packages:** `cd ~/standing-wave-machine && npm ci && npm test`.
6. **Run it**, in tmux or as the service (above). The first start trains,
   which takes a few minutes on the Pi; nothing sounds until it is done.

### Getting the data off the Pi

The recordings and session logs (see "What a run writes" below) stay on the
Pi until copied. Copy them to your computer with the commands below, **run
on your computer** (not on the Pi), from this project's folder (wherever
you cloned it), since `data/...` is a path relative to where you are.

On macOS or Linux, with `rsync` (built into macOS; `sudo apt install
rsync` on Debian/Ubuntu if missing):

```
cd <this project's folder>
rsync -av pi@<pi-address>:standing-wave-machine/data/recordings/ data/recordings/
rsync -av pi@<pi-address>:standing-wave-machine/data/sessions/ data/sessions/
npm run repair
```

`rsync` copies only what is new or changed, so running it again is quick.

On Windows, in PowerShell, with `scp` (part of the OpenSSH client, built
into Windows 10 and later). It copies every file each time, so it is
slower than `rsync` on later copies; under WSL the `rsync` commands above
work as they are.

```
cd <this project's folder>
scp -r pi@<pi-address>:standing-wave-machine/data/recordings data/
scp -r pi@<pi-address>:standing-wave-machine/data/sessions data/
npm run repair
```

**Why `npm run repair`:** the Pi is usually switched off at the wall rather
than stopped, so the file being written often ends in a broken last line
(zero bytes, a half-written row, or a row whose time goes back). `npm run
repair` cuts each damaged file in `data/recordings/` and `data/sessions/`
back to its last whole line. It reads only the end of each file, leaves
alone files changed in the last minute (still being written) and puts back
any file it cannot make read. `npm run installation` runs it on the Pi at
every start; run it yourself on copies you pull, since they may have been
copied before the Pi restarted.

**Times after a power cut:** the Pi has no clock battery. After a power cut
it starts at the time it was switched off, so the file is named with that
stale time, and then the clock jumps forward when the Pi reaches the
internet, leaving a gap in `t_ms` partway through the recording. Filenames
after a power cut are not real start times.

## What a run writes (the archive)

`npm run installation` runs live **and records both halves the gallery
archives**:

- `data/recordings/<start time>.csv`: **the battery data**, everything the
  boards sent (voltage, board activity, board spikes, which batteries were
  silent), replayable with `dev:rapidlib:replay`. Written by `--record`
  (or `npm run record` without the ML).
- `data/sessions/<start time>.jsonl`: **the ML output**, written by every
  run. The first line names every value. Then:
  - one line per tick (20 a second): `timestamp`, `simulatedTimeMs`,
    `measurements` (the choir model's inputs) and `outputs` (the choir's,
    then each battery model's 13 by name, e.g. `battery 21 tempo`, in battery
    order). A left-out battery logs -1. The choir's are named
    `choir output 1` and so on.
  - one line per note sent: `timestamp`, `simulatedTimeMs`, `address`,
    `values` (the seven numbers).

### Seeing and hearing a session (without Max)

`npm run to-midi` turns the latest session log into a MIDI file next to it
(`npm run to-midi -- <session.jsonl> [--out <file.mid>]` for another one).
Open it in any DAW (Ableton Live, Reaper or Bitwig on any system,
GarageBand or Logic on macOS) or Max to see what the listener was
sent as a piano roll and play it on any instrument, to compare with what
the Max patch makes of it:

- tracks in this order: `health <id>` for every battery, then
  `movement <id>`, `spike <id>`, then `choir` (a battery with no notes in a
  layer has no track for it);
- one tick per millisecond of wall-clock time, at 120 bpm (the music runs
  on the clock, not on signal time);
- each note as sent: pitch, velocity, length, with its CC 71
  (resonance), 74 (cutoff) and 91 (reverb) just before it;
- each battery's health notes on its own MIDI channel (in id order: 11 on
  1, 12 on 2, ...), every battery's movement notes on 13 and spike notes on
  14 (so a synth can tell the layers apart), the choir on 16;
- the choir's 6 values as CC 20-25, and each battery's state on its health
  track: CC 102 health across the zones (0 dying ... 127 drowned), 103
  movement, 104 board activity. The choir is numbers, not notes: map its
  CCs to a sound to hear it.

Both are written as they happen, so a power cut loses at most the last
line. While the installation runs they grow by several hundred MB a day
and stay on the machine until copied off. The performance installation has
finished, so the recordings in `data/recordings/` are not growing for now (see "Getting the data off the Pi"); how they reach the
gallery's own archive is not decided yet.

## Training

The models only change when you retrain; a live run never learns.

```
npm run train -- data/training/rapidlib/situations-plan.json
```

A plan holds `situations` (described moments, inputs set by name) and/or
`recordings` (stretches of a CSV with the outputs they should give). Training
writes `data/training/lessons/choir.json` and
`battery.json`, which the run loads at start. The plan format is in
the "Training plan" section of `CLAUDE.md`.

`situations-plan.json` starts with stretches of real recordings
(`data/recordings/2026-11-23T15-06-44.601Z.csv` and
`2026-11-24T14-10-51.251Z.csv`): an ordinary moment as the batteries really
are, busy and quiet moments of single batteries, a river battery beside a
lone one. They are in git with every other recording, so any clone can
train.

**The installation keeps itself up to date.** `npm run installation` first
runs `npm run repair`, then trains, but only when it must
(`npm run train -- <plan> --if-needed`): when a lessons file is missing,
the plan changed after the lessons were made, or the program now hears
other inputs than the lessons were made for. Otherwise it starts at once.
So after changing the plan or the code: push, pull on the Pi, restart the
installation. Training takes a few minutes on the Pi, during which nothing
sounds. Nothing needs copying, and the lessons stay out of git.

**Damaged recordings.** A power cut leaves zero bytes, or a half-written
line, at the end of the recording and the session log being written.
`npm run repair` cuts each back to its last whole line (every whole row is
kept), checks it reads, and deletes its backup. Files changed in the last
minute are still being written, and empty recordings (a run stopped at
once) hold nothing to repair; both are left alone. A file it cannot make
readable is left as it was and reported.

## Next: river learning (designed, not built)

Today the models learn only from the training plan. The next stage lets
the installation keep learning from its own batteries, day after day, the
way a river is shaped by the water that runs through it ("river learning"
is a working name). The design is in
[`docs/river-learning.md`](docs/river-learning.md). In short: a command
turns battery data not yet processed into a small, readable layer per day;
ordinary days change nothing, unusual moments lay down new lessons that
settle in if they last and wash away if they don't; each layer is
committed, so the river can be rolled back to any day. A nightly pipeline
on the Pi runs it; a development computer just pulls `main`. How fast it changes is set
in `src/config.ts`, and leaving it out keeps today's behaviour.

Delivery, in tickets (each written as scenarios in the design):

| Ticket | Delivers |
| --- | --- |
| R1. Layers | The day's layer format (readable, versioned, the basis of an API) and the bed rebuilt from the plan plus layers; rollback by removing layers. |
| R2. The cycle | The command that turns unprocessed data into layers: unusual moments become lessons, with outputs blended from what was played and the nearest situation. |
| R3. The first layers | The existing recordings laid down as the first layers. |
| R4. The pipeline | The nightly run on the Pi: repair, cycle, train, check, commit, push; nothing committed if a step fails. |
| R5. Erosion and succession | Lessons wear down; new ones settle in if they last. |
| R6. The delta's lobes | Solo episodes build lobes; lasting ones join the main models; avulsion keeps variety. |
| R7. Floods | Reset to a chosen day; events such as a battery dying wash away recent lessons. |

**Not started yet.** First come the prerequisites listed in the design:
the name (P1), what is committed each day (P2), the layer format (P3),
which remote the Pi pushes to (P4), whether the placeholder recordings
join the first layers (P5), how unusualness is measured (P6) and how
lesson weight is handled in training (P7).

## Where to find things

| Question | Look in |
| --- | --- |
| Every setting: ports, addresses, channels, rates | `src/config.ts` (`SETTINGS`; each one has a comment) |
| Which board channel is which battery id | `liveInput.channels` in `src/config.ts` (`lilygoBatteryId` → `oscId`) |
| A Max/RNBO patch that plays everything we send | `max/standing-wave-machine.maxpat` |
| Synths that play its MIDI, and which layer turns which dial | `max/granular-synth.maxpat`, `max/additive-synth.maxpat`; the table in `max/swm-synth-control.js` |
| What a session sounded like, without Max (MIDI file) | `npm run to-midi`; `src/session-to-midi.ts` |
| How a battery's id is chosen (live, replay, simulator) | `batteryIds` in `src/run-rapidlib.ts` |
| What the output values mean | `outputMeanings` and `situations` in `data/training/rapidlib/situations-plan.json` |
| What each battery is measured by (the models' inputs) | `channelMeasurements` in `src/config.ts` |
| What only the choir hears (slow health: level and trend) | `choirMeasurements` in `src/config.ts` |
| Mock recordings of slow health (falling, rising, dying, ...) | `npm run mock:choir` → `data/mock/choir-*.csv`; the list is `CHOIR_MOCKS` in `src/make-mock-csv.ts` |
| The full list of input names a plan can use | `channelInputs`/`groupInputs` in `src/measurements/channel-measurer.ts`; `npm run train` lists them if one is misspelt |
| How spikes are detected, sized and confirmed | `spikes` in `src/config.ts`; `src/measurements/channel-measurer.ts` |
| Solos and deltas: who leads, who joins, how fast deltas wash away | `delta` in `src/config.ts`; `src/delta.ts`; the delta situations in `situations-plan.json` |
| What happens to a battery that stops sending | `brokenBatteries` in `src/config.ts`; `src/signal/osc-source.ts` |
| How the boards' messages are read | `src/signal/osc-source.ts` (`readBoardMessage`) |
| How the program is wired together | `src/run-rapidlib.ts` (commented steps) |
| How training works | `src/train.ts` (command), `src/training.ts` (plan → lessons) |
| Why a setting is refused at start-up | `checkConfig` in `src/config.ts`; the error names the setting |
| The CSV recording format | `src/signal/csv.ts` |
| What the program must do, in plain words | `src/**/*.requirements.test.ts` |
| What happened in a run (the archive) | `data/sessions/<start time>.jsonl` (ML output; first line names the values) and `data/recordings/<start time>.csv` (battery data) |
| What comes next: learning day by day, like a river | [`docs/river-learning.md`](docs/river-learning.md) (design, not built) |
| The Pi: finding it on a new network, login, RNBO web interface, pushing code | "The Pi" above ("Finding the Pi's address") |
| Keeping it running on the Pi (tmux, or the service that starts at boot) | "Running it on the Pi" above; `pi/standing-wave-machine.service` |
| Setting up a new Pi | "Setting up a Pi from scratch" above |
| Copying the recordings and session logs off the Pi | "Getting the data off the Pi" above (`rsync` or `scp`, then `npm run repair`) |
| How the health patterns are composed (key, tempo, evolving) | `src/composition.ts`; settings in `composition` in `src/config.ts` |
| How movement and spike notes are made | `src/notes.ts`; settings in `notes` in `src/config.ts` |
| What the battery model hears of what it just played | `src/played-notes.ts`; settings in `notes.history` in `src/config.ts` |
| What each battery-model output does to the music | `VOICE_CONTROLS` in `src/composition.ts`, `URGES` in `src/notes.ts` |
| The command for the installation | `npm run installation` in `package.json` (repair, train if needed, run) |
| A recording or session log a power cut damaged | `npm run repair`; `src/repair-recordings.ts` |
| Whether the installation will retrain at start, and why | `whyTrain` in `src/train.ts` (`--if-needed`) |
| The SuperCollider stand-in and its controls | `audio/standing-wave-machine.scd` (table near the top) |
| How the simulator imitates the batteries | the constants at the top of `src/signal/simulator.ts` |
| The website built from the installation's data: architecture, approaches, MVP, the lead artist's demo | [`website/`](website/README.md) |
| The signal, design decisions, open questions | `CLAUDE.md` |

Every source file starts with a short comment saying what it does and what it
must not do; read that first.
