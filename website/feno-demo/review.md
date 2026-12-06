# Review of FENO's demo

**Reviewed version:** `original/index.html` as first committed (2026-12-06).
**Also received:** `original/Final Irwell Soundscape beyond.wav` (not in git;
see "The soundscape" below).

## What it shows

Four LilyGO screens stand side by side, like the column at Hothouse. Each
draws its two batteries (a and b) as a contour-line "river" scrolling down
the screen, its banks widening with voltage and activity. A spike puts a
pink shape on the river, which is then stamped into a 15-minute memory
column on the right. The visitor's cursor is a six-legged crawler that
walks along the contour lines. Over a screen, it opens that screen's sound.
A thin "ML" strip shows four model outputs, one per screen. Work / About /
Credits open a full-screen panel (placeholder photos, draft text).

The look is strong and specific: it reuses the screens' own drawing and
palette, so the site looks like the installation.

## How it is built

One self-contained HTML file: inline CSS and JS, no build step, no
libraries. The only outside request is Google Fonts (IBM Plex Mono,
Silkscreen).

| Part | What it does | Real or mocked |
| --- | --- | --- |
| `makeRow()` | one row every 100 ms: `001a_mv`, `001a_act`, `001a_spike` ... for 8 batteries | **mocked**: seeded sine + random walk + random spikes |
| `runML()` | 16 inputs (8 mV, 8 activity) -> 4 outputs | **mocked**: random fixed weights, a stand-in for RapidLib |
| `Screen` | port of the LilyGO drawing: marching-squares contours, spike shapes, 15-min memory | real design, mock data |
| Sound | Web Audio: per screen 2 oscillators + filtered noise, delay, a ping per spike; louder and brighter under the crawler | its own synth, not the installation's |
| Crawler | pointer-following creature whose feet snap to contour points | page only |

## What to keep

- The four-screen column and the river drawing: the site's identity.
- Spikes as shapes that assemble, then go into a memory. It reads clearly
  and matches our spike layer.
- The crawler as the way in: the visitor "disturbs" a battery by being on
  it. It is a good idea for interaction without UI chrome.
- Sound off by default, with one Sound button (browsers need a click
  anyway).
- One file and no framework. It is easy to host, and a good starting point
  for a demo.

## Problems

Data and model (the biggest gaps between demo and real):

1. **The data shape is not ours.** Our recordings are
   `t_ms,ch1..ch12,act_chK,spike_chK,stand_ins` with a `# ch1=/sw/001a ...`
   comment, at ~5 readings a second per channel. The demo expects
   `<id>_mv/_act/_spike` columns every 100 ms. We need an adapter, or a
   reduced export in whatever shape the page settles on. The comment in
   `makeRow` ("load the CSV ... rows[i++]") won't work on our files as they
   are.
2. **Only 8 of the 12 channels.** Board 005 (4 channels) is missing: four
   screens of two each. Decide whether the site shows a fifth screen, or
   only what Hothouse showed.
3. **The ML strip is invented.** The real models' output is already logged:
   the choir's 6 values, 14 per battery, and every note sent (session logs).
   Replaying the log is faithful and cheap. Running RapidLib in the browser
   would also mean porting the whole measurement pipeline
   (`ChannelMeasurer`). "4 outputs, one per screen" doesn't exist in our
   models.
4. **The sound is not the installation's sound** (see "What it tells the
   architecture").

Code:

5. `<title>`, `<meta>`, `<link>` and `<style>` sit in `<body>`; `<head>` is
   empty. Browsers cope, but the title and viewport meta belong in `<head>`
   (sharing previews, SEO). The `claude:viewport-fit-sides` meta suggests
   it was made as a Claude artifact. It does nothing elsewhere.
6. Accessibility:
   - `cursor:none` on everything hides the pointer, and the crawler trails
     behind it (it eases 10% per frame). Hitting the nav buttons is
     guesswork.
   - Only a pointer can drive the crawler, so keyboard users can't
     disturb a screen.
   - The panel doesn't move focus into itself or trap it.
   - `prefers-reduced-motion` only stops the idle wander. The river, the
     particles and the crawler's legs still move.
7. The Sound button reads the audio state from a 60 ms `setTimeout`
   instead of waiting on the `resume()`/`suspend()` promises. On a slow
   device the label can be wrong.
8. Every frame (60 a second):
   - `updateAudio` schedules 20 parameter changes.
   - The ML strip rebuilds its HTML.
   - Each screen runs marching squares over 136×33 cells at 4 contour
     levels.

   That's fine on a laptop, but worth measuring on a phone. The
   oscillators run all the time, even when silent.
9. The 15-minute memory and the activity it shows run on frame time
   (`performance.now()`, summed per drawn frame), not on data time. That
   breaks as soon as replay runs faster or slower than real time, or the
   tab is hidden.
10. A function named `open` hides `window.open`, and `ping` is a global set
    from inside `startAudio`. These are harmless now but fragile.
11. Content: the credits are marked draft (names to confirm), the photos
    are placeholders, and the footer says "prototype · data playback".

## What it tells the architecture

- It points to **replay in the browser** (`../architecture/approaches/browser-replay.md`),
  with data reduced ahead of time, not fetched live.
- Its own synth answers "does the page play sound?" with yes. But it
  raises a question it doesn't answer: which sound? The Irwell soundscape
  (below) is the stronger candidate for the main sound.
- It needs a data export step in any case: our raw files are hundreds of
  MB.

## The soundscape

`Final Irwell Soundscape beyond.wav`: 20 min 21 s, stereo, 48 kHz, 24-bit,
350 MB. It isn't in the HTML.

Loudness (RMS every 30 s) shows a **composed arc, not a loopable bed**:

| Time | Level | |
| --- | --- | --- |
| 0:00-12:30 | very quiet, about -46 to -30 dB | sparse, field-recording quiet |
| 12:30-14:00 | rises fast to -19 dB | the build |
| 14:00-19:30 | loud, about -27 to -19 dB | the main body |
| 19:30-20:21 | falls away | the ending |

What this means for using it:

- Looped under the synth, the first 12 minutes would hardly be heard, and
  the ending would jump back to silence. It is a piece with a timeline.
- 350 MB can't ship. As Opus or AAC at ~128 kb/s it is about 20 MB,
  streamed by an `<audio>` element. Decoding the whole file into Web
  Audio would take about 470 MB of memory: too much, especially on phones.
  Streaming still lets Web Audio filter it (`MediaElementAudioSourceNode`).
  Granular effects would need short decoded excerpts.

Options are in `../architecture/README.md` ("The soundscape").
