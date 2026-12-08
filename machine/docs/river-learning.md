# River learning: the next stage (design)

("River learning" is a working name; see [Naming](#naming).)

**Status: designed, not built. Not started until the
[prerequisites](#prerequisites-resolve-before-starting) are resolved.** This describes how the installation could
keep learning from its own batteries, day after day, the way a river is
shaped by the water that runs through it. Nothing here exists in the code
yet. What is still to be settled is listed as prerequisites at the end;
decisions taken are stated plainly.

## Why

Today the models learn once. You write a training plan (described situations
and stretches of recordings, each with what it should sound like), `npm run
train` turns it into lessons, and the models stay exactly as they are until
the plan changes. The batteries play the models; the models never learn from
the batteries.

A river is never finished. Its water reshapes its bed every day, and the bed
it leaves is what tomorrow's water flows over. River learning makes the
models the same: each day's battery data reshapes the lessons, each day
builds on the lessons the days before left, and the piece slowly becomes its
batteries' own, while staying recognisably yours.

## Words used here

- **Lesson**: one thing a model learns: inputs (what the batteries were doing)
  and outputs (what it should sound like then). The outputs half is sometimes
  called the label.
- **The models**: the battery model (each battery's voice), the choir model
  (all of them together), and the delta's own two models (solos and their
  followers; an optional layer blended in as strongly as the delta is active).
- **The bed**: all the lessons the models currently learn from.
- **The water**: a day's battery data (recordings) and what the installation
  played (session logs).
- **A layer**: what one day did to the bed: the lessons it deposited, eroded
  and let settle. See [Layers](#layers-what-goes-into-git).

## The science: how rivers change

Fluvial geomorphology, the study of how rivers shape and are shaped by their
beds, rests on a few principles. River learning follows them.

1. **Rivers seek a balance** (Lane's balance, 1955). A river adjusts its slope
   and channel until it carries exactly the sediment it is given. Given more
   than it can carry, it deposits; given less, it erodes. In balance, little
   changes.
2. **Nothing moves below a threshold** (Hjulström, 1935; Shields, 1936). A
   grain moves only once the flow is strong enough to lift it, and bigger
   grains need stronger flows. On most days the bed does not move.
3. **The flow reworks only the bed it passes over.** Where water runs it
   erodes and redeposits. Old floodplains it no longer reaches are left as
   terraces, untouched.
4. **Moderate floods do most of the shaping** (Wolman and Miller, 1960). The
   flows that fill the channel every year or two do more work over time than
   everyday flow or rare catastrophes. Rare large floods can reset a valley.
5. **Vegetation stabilises the banks** (riparian succession). Pioneer plants,
   willows and the like, colonise fresh bars after a flood. A bar that
   survives long enough is bound by roots and becomes established land; a
   flood can reset that succession.
6. **Deltas build land, then switch.** Where a river meets still water it
   slows and drops its sediment, building a lobe of new land. When a lobe
   builds too high, the river abruptly abandons it for a new course
   (avulsion) and starts another lobe; the old one remains and slowly
   settles. Built-up delta land, given time, becomes mainland.

## The mapping: one system

| River | River learning |
| --- | --- |
| Water | A day's battery data and what the installation played. |
| Bed | The lessons. |
| **Balance** | Where today's batteries did what the lessons already cover, nothing changes. Learning happens only where bed and water disagree. |
| **Threshold** | A moment must be unusual enough, far enough from every lesson the models already have, before it can deposit anything. Ordinary days leave the bed alone. |
| **Reworking** | Today's moments erode older lessons near them and deposit new ones. Lessons from states the batteries did not visit today stay untouched, like terraces, and still sound if the batteries return there. |
| **Succession** | A new lesson starts as a pioneer: light, easily washed out by the next days. Each day it survives it gains weight, until it is established. Your described situations are old rooted land that only a flood moves. |
| **Deltas** | New learning about solos lands in the delta first: an episode of one battery leading with followers builds a lobe of lessons for the delta's own models, lightly blended and easy to undo. A lobe that lasts long enough is absorbed into the main models (delta land becoming mainland). When one kind of solo dominates the delta, new deposits start a new lobe instead (avulsion), which keeps variety. |
| **Floods** | A flood resets the bed to the way it was on a chosen day (a rollback), or a large event (a battery dying, drowning or being replaced) washes away recent pioneers and leaves the established land. |

## The cycle: a command over unprocessed data

The cycle is a command (name to be decided, e.g. `npm run river`) that
processes whatever battery data has not been processed yet. Each layer
records which recordings and session logs it was made from, so "not
processed" simply means "not named in any layer". The command can run
nightly, by hand, or after the Pi has been off for days: it catches up,
writing one layer per day of data.

Not every recording or session produces lessons. Most days are ordinary,
and an ordinary day's layer records that it was processed and changed
nothing. Learning happens only where the batteries did something the
lessons do not already cover.

For each day of unprocessed data, the river:

1. **Repairs** the day's recordings and session logs (`npm run repair`, as now).
2. **Measures** each moment of the day's recordings through the same
   measurements the models hear (battery and choir inputs, and the delta's).
3. **Finds the unusual moments**: those whose inputs are further than the
   threshold from every lesson in the bed. Ordinary moments are left; they
   only confirm the bed (balance).
4. **Erodes**: older lessons close to today's moments lose weight, more for
   pioneers, little or none for established lessons and your situations.
   Lessons that reach no weight are removed.
5. **Deposits**: each unusual moment becomes a new pioneer lesson, its
   outputs taken from the blend described under
   [What a new lesson sounds like](#what-a-new-lesson-sounds-like). Moments
   inside a delta episode go to the delta's models, as a lobe.
6. **Lets the banks settle**: every lesson that survived the day grows a
   little older; pioneers past the succession age become established; delta
   lobes past their age are absorbed into the main models.
7. **Checks for avulsion**: if one lobe holds more than its share of the
   delta, it is closed and the next episode starts a new one.
8. **Trains** the models on the new bed (training only when the bed changed).
9. **Writes the day's layer** and commits it to git.

A day with nothing unusual writes a layer that changes nothing and leaves
the models as they were.

### How weight works in RapidLib

RapidLib has no per-lesson weight. As with situations today (`weight`), a
lesson's weight is how many identical copies the model learns from: a
pioneer is one copy, an established lesson several. Training time grows with
the number of copies (about 12 s for 3,000 today), so erosion is also what
keeps the bed from growing forever.

## What a new lesson sounds like

A new lesson's inputs come from the batteries; its outputs (what it should
sound like) have to come from somewhere, since nobody writes them by hand.
**Decided: the source is configurable, and the expected setting is a blend
of two sources:**

- **What it played**: the outputs the installation actually sent at that
  moment, from the session log. The river keeps its own voice; on its own,
  it changes only by which lessons are deposited, eroded and settled, and it
  can narrow into habit.
- **The nearest situation**: the outputs of the described situation whose
  inputs most resemble that moment. Your intentions are pressed into every
  new layer; the batteries decide where they apply.

The blend is a setting (e.g. 60% what it played, 40% the nearest
situation). A third source, **you, by ear** (listening back to a day and
marking moments), is kept in the design as a possible later addition: an
occasional flood of intention rather than part of the daily cycle.

Note for building it: the session logs record the choir model's inputs and
every output sent, but not each battery's inputs; those come from running
the day's recording back through the measurements (deterministic, as
training does today), matched to the session log by time.

## Layers: what goes into git

Each day's changes are committed to git, so a day that takes an unexpected
turn can be rolled back, and a flood can reset the river to a chosen moment.

**Open question: what is committed.** The leaning is toward layers.

| Option | Each day's commit | Rolling back |
| --- | --- | --- |
| **The day's layer** (leaning) | A small file listing what the day deposited, eroded and let settle. The bed is your plan plus every layer, read in order like rock strata. | Remove the layers after the chosen day. |
| The whole lessons files | About 1 MB changed a day, a few hundred MB a year in the repo. | Check out the chosen day. |

A layer is readable in a way a lessons file is not. A lessons file is
thousands of rows of numbers, and a day's change to it is a sea of
differing numbers. A layer says in a few lines what the day did and when:

```json
{
  "day": "2026-11-25",
  "deposited": [
    { "from": "the restless spell, 15:20-15:35", "lessons": 12, "into": "battery model" },
    { "from": "001a's solo, 18:02-18:09", "lessons": 6, "into": "the delta" }
  ],
  "eroded": [{ "laid down": "2026-11-21", "lessons": 5, "by": "today's calm afternoon" }],
  "settled": [{ "laid down": "2026-11-22", "now": "established" }]
}
```

Over months the layers become a diary of how the instrument grew, which is
also an archive the gallery could keep. Layers would live in a folder only
the river writes (e.g. `data/river/`), so the Pi's daily commits never
conflict with code changes made on a development computer.

**Layers as the basis of an API.** A layer is a small, stable, readable
record of one day. The same format can be what other things read: a page
showing the river's diary, a listener in Max reacting to how much the river
changed today, an archive export. The format should be designed as that
public shape from the start (versioned, documented), not as an internal
detail.

## The pipeline

Running the cycle every day is continuous training: an automated pipeline,
in the sense of CI/CD (continuous integration and delivery), run on a
schedule. The data lives on the Pi, so it runs there, from a scheduler (a
systemd timer or cron job), with these steps in order, stopping and
reporting at the first failure:

1. Repair the recordings and session logs (`npm run repair`).
2. Run the cycle over the unprocessed data, writing a layer per day.
3. Train the models on the new bed.
4. Check the models load and play (a short replay).
5. Commit the layers and push them to the shared remote.

Nothing is committed unless every step passed; a failed night leaves the
bed as it was and is retried the next night. A development computer never receives
anything directly: it pulls `main` from the remote like any other change.

## Settings

All of it is configuration (`src/config.ts`), so how fast and how easily the
river changes is tuned without touching code. A first sketch, names and
values to be decided:

```ts
river: {
  // How unusual a moment must be, as distance from the nearest lesson, before it moves anything.
  threshold: 0.15,
  // How strongly today's moments wear down older lessons near them (pioneers fully, established barely).
  erosion: 0.3,
  // Days a pioneer must survive to become established, and the weight it then carries.
  establishedAfterDays: 7,
  establishedWeight: 5,
  // Days a delta lobe must last before the main models absorb it.
  deltaToMainlandDays: 14,
  // The most of the delta one lobe may hold before the next episode starts a new one.
  avulsionShare: 0.5,
  // Where new lessons' outputs come from.
  labels: { played: 0.6, nearestSituation: 0.4 },
  // What counts as a flood besides a manual rollback.
  floods: { batteryDies: true, batteryReplaced: true },
}
```

Leaving `river` out of the settings switches river learning off: the models
then behave exactly as today, learning only from the plan.

## Floods

- **Manual flood**: reset the bed to a chosen day (removing the layers after
  it, or reverting their commits). This is the rollback.
- **Event flood**: a battery dying, drowning or being replaced washes away the
  pioneers near it and leaves the established land and your situations.
  Which events count is a setting.

## Safeguards

- **Off means unchanged.** Without `river` in the settings, nothing of this
  runs, as with the delta.
- **Your situations are bedrock.** They are never eroded, except by a manual
  flood you choose.
- **Against narrowing.** The threshold (ordinary days change nothing), the
  nearest-situation share of the labels and avulsion all push against the
  river settling into one habit.
- **Bounded size.** Erosion removes as well as deposits; training time is
  watched in each day's report.
- **A cut mid-cycle loses nothing.** The layer is committed only after the
  models are trained, so a power cut during the night leaves yesterday's bed.

## Delivery: tickets

Each ticket works on its own, is switchable, and is written as scenarios: a
situation, then what the program must do. Each scenario becomes a
requirement test. Tickets are built in order; each depends on the ones
before it unless it says otherwise.

### R1. Layers

The format of a day's layer, and the bed rebuilt from the plan plus layers.

- A layer names its day, the recordings and session logs it was made from,
  and the lessons it deposited, eroded and let settle, each with when and
  why, in plain words a person can read.
- Reading the plan and then every layer in order gives the bed; the same
  layers always give the same bed.
- Removing the layers after a chosen day gives that day's bed exactly (the
  rollback).
- A layer that changed nothing is valid and says so.
- The format is versioned and documented, so other things can read it.

### R2. The cycle: unusual moments become lessons

The command that turns unprocessed data into layers (deposits only; the bed
only grows).

- Data named in a layer is never processed again; data in no layer is.
- After days without running, it catches up with one layer per day of data.
- An ordinary day (no moment past the threshold) writes a layer that
  changes nothing, and the models are not retrained.
- A moment further than the threshold from every lesson deposits a pioneer
  lesson; its outputs are the configured blend of what was played and the
  nearest situation.
- A moment inside a delta episode deposits into the delta's models.
- Without the `river` setting, nothing runs and the models behave as today.

### R3. The first layers

The existing recordings and session logs are laid down as the first layers.

- Each day already recorded becomes one layer, oldest first.
- Afterwards the bed holds the plan plus those layers, and the cycle finds
  nothing left to process.

### R4. The pipeline on the Pi

The scheduled run.

- Each night, repair, cycle, train, check and commit run in order.
- A failing step stops the night: nothing is committed, the bed and models
  stay as they were, and the failure is reported.
- The layers are pushed to the shared remote; development computers get them by pulling
  `main`.
- A night interrupted by a power cut is completed the next night.

### R5. Erosion and succession

- Today's moments wear down older lessons near them: pioneers fully,
  established lessons barely, the described situations not at all.
- A lesson worn to nothing is removed, and the layer says so.
- A pioneer that survives the configured number of days becomes
  established and carries the established weight.

### R6. The delta's lobes

- An episode of one battery leading with followers builds a lobe in the
  delta's models.
- A lobe that lasts the configured number of days is absorbed into the main
  models.
- When one lobe holds more than its configured share of the delta, the next
  episode starts a new lobe (avulsion).

### R7. Floods

- A manual flood resets the bed to a chosen day.
- A configured event (a battery dying, drowning or replaced) washes away the
  pioneers near it and leaves established lessons and the situations.

### Later (not a priority)

- **Daily and seasonal rhythm**: microbial fuel cells respond to temperature
  and light, so time of day could become a measurement.
- **Marking moments by ear**: listening back to a day and marking moments, as
  an occasional flood of intention.
- **An API over the layers**: a page or service reading the river's diary.

## Naming

"River learning" is a placeholder. The name should say what it does in the
piece's own language, and give the command its name. Candidates:

| Name | Why | Command |
| --- | --- | --- |
| **Sediment** | Lessons are sediment the water lays down and carries away; layers are its strata. | `npm run sediment` |
| **Riverbed** | The lessons are the bed the music flows over, reshaped by every day's water. | `npm run riverbed` |
| **Alluvium** | The loose, moving material a river leaves on its plain, as distinct from bedrock (your situations). | `npm run alluvium` |
| **Strata** | Names the layers, the readable record of each day. | `npm run strata` |
| **Meander** | How a river slowly finds its own course. | `npm run meander` |

## Decided

- A new lesson's sound is a configurable blend of what was played and the
  nearest situation.
- How fast and how easily the river changes is set in config; leaving it
  out keeps today's behaviour.
- The cycle is a command over unprocessed data; not every day produces
  lessons.
- The existing recordings become the first layers.
- Layers are pushed to the shared remote by the Pi's pipeline; development computers pull
  `main`.

## Prerequisites: resolve before starting

No ticket starts until each of these is resolved and recorded under
[Decided](#decided). Each says what is to be decided, who decides, and which
tickets wait on it.

| # | Prerequisite | Options | Decided by | Blocks |
| --- | --- | --- | --- | --- |
| P1 | **The name**, which also names the command, the setting and the layers' folder. | Sediment, Riverbed, Alluvium, Strata, Meander, or another (see [Naming](#naming)). | You | All |
| P2 | **What is committed each day.** | The day's layer (leaning), or whole lessons files. | You | R1 onwards |
| P3 | **The layer format as an API**: what it promises to readers and how it is versioned. | A written format with a version number, agreed before any layer is written, since every later layer and reader depends on it. | Design, agreed with you | R1 onwards |
| P4 | **Which remote** the Pi pushes its layers to. | The bare repository on the Pi that development computers push code to today, or a hosted one (e.g. GitHub) that both pull from, which also keeps a copy off the Pi. | You | R4 |
| P5 | **Whether the placeholder recordings** (before 22 Nov) join the first layers, or only the real batteries' since. | Real only; or both, the placeholder as valid behaviour a battery could show. | You | R3 |
| P6 | **How unusualness is measured**: distance between a moment and the nearest lesson, in which inputs, scaled how; and a first threshold. | Worked out on the existing recordings, and shown to you as how many moments a day would become lessons. | Design spike, agreed with you | R2 |
| P7 | **How weight maps to copies** in RapidLib, keeping training time bounded as the bed grows. | Worked out from training times on the Pi for beds of different sizes. | Design spike | R2, R5 |

A design spike is a short piece of investigation, not production code: it
answers the question with numbers from the real recordings and the Pi, and
its answer goes into this document.
