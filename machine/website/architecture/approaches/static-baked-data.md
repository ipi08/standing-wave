# Static page, data baked at build

**Status:** candidate

## In one paragraph

A script in this repo reads recordings and session logs and writes small,
pre-summarised JSON (e.g. one point per battery per minute, notes counted
per window). A static page draws from that JSON. No server, hostable
anywhere.

## Data

To fill in: target size, which runs, what resolution.

## Sound and visuals

## Hosting and build

## Strengths

- Simple, cheap, durable; the reduction script can reuse the CSV and
  session-log readers already in `src/`.

## Weaknesses and risks

- Static: nothing changes unless rebuilt.

## What it would take for the MVP

## Notes and links
