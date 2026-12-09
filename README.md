# Standing Wave — website

Web version of Standing Wave /FENO (Beyond, Hothouse, MediaCity, 2026).
Machine learning: Robyn M. Ha. Soundscape: Lizzie King.

## Structure

- index.html — screens, crawler cursor, sound, menu
- audio/ — soundscape (MP3), playing by itself on a loop
- photos/ — low-res images

## How the page works

The page replays a 20-minute recording from the installation and draws it on four screens. In parallel a background thread trains the installation's own machine-learning model. It then plays the recording to them. Their outputs are drawn in the ML strip, and they also shape the synth that plays along with the soundscape.

### Flow

```
recording + lessons (embedded in index.html, compressed)
        │
        ▼
models' worker (background thread)
   unpack → read rows → train models (15–25 s) → run models on the recording
        │                                   │
        │ rows                              │ outputs (5 per second of recording)
        ▼                                   ▼
data clock ── picks the row playing now ──► screens, ML strip, synth
```

1. When the page loads, it starts the models' worker and hands it the recording and the lessons.
2. The worker sends the recording's rows back first, so the screens start playing straight away. Training happens while the screens play.
3. Once trained, the worker runs the models over the recording and sends back their outputs as it goes. Each output is tied to a row of the recording.
4. Ten times a second, the data clock works out which row of the recording is playing now. The screens draw that row. The ML strip and the synth use the latest model output at or before that row.
5. The first rows of the recording are only used to settle the models' measurements, so playback starts after them. When playback reaches the end, it loops back to that point.

### Sections of index.html

The script in `index.html` is split into sections, each marked by a `/* ===== name ===== */` comment:

| Section        | What it does                                                                                                     |
| -------------- | ---------------------------------------------------------------------------------------------------------------- |
| data           | Holds the recording's rows and the data clock, which turns time since playback started into the row playing now. |
| ML             | Starts the models' worker and receives the rows and the model outputs from it.                                   |
| screens        | Draws the four LilyGO screens: each battery's mV, board activity and spikes.                                     |
| sound          | Plays the soundscape on a loop, handles browsers that block autoplay, and runs the Sound button and the synth.   |
| crawler cursor | The crawler that follows the pointer.                                                                            |
| ML strip       | Draws the choir model's six outputs over time, labelled by name, and shows the training status.                  |
| loop           | The animation loop: every 100 ms it moves the screens to the row the data clock picks, then redraws everything.  |
| menu           | The Work, About and Credits panels.                                                                              |

## The recording and the models

The screens play 20 min 21 s (the soundscape's length) recorded at the installation on 25 Nov 2026, about 18:40–19:00, from all 12 batteries at 20 readings a second, looping. The 8 batteries of boards 001–004 are drawn.

What it shows:

- Boards 001 and 004 wander around distinct voltages: 001a ~856 mV, 001b ~833, 004a ~654, 004b ~612. The range of each is a few mV with 004a being the most, 646–661 mV. All spike 6–11 times in the 20 minutes.
- The other eight (002, 003, 005) sit together at ~279–286 mV, not moving above 1 mV and never spiking.
- No slow drift: each battery's average over these 20 minutes is within 1 mV of its average over the half hour before.
