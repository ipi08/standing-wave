# Website

A single-page site built from what the installation captured while it
played: the battery recordings (`data/recordings/`) and the session logs of
what the models sent (`data/sessions/`). We do not have every run's data,
but enough to mock from.

This folder keeps the site's knowledge in the same repo as the instrument,
for now. Nothing here is imported by `src/`, and nothing in `src/` knows
about the site.

| Folder | What it holds |
| --- | --- |
| [`architecture/`](architecture/README.md) | The living architecture document: the data, the constraints, the approaches we are weighing, the decisions taken, open questions |
| [`architecture/approaches/`](architecture/approaches/README.md) | One file per approach, compared side by side |
| [`architecture/mvp/`](architecture/mvp/README.md) | What the MVP is, one file per MVP version |
| [`demo/`](demo/README.md) | Our own demo of the site, built up as the architecture settles |
| [`feno-demo/`](feno-demo/README.md) | The lead artist's (FENO) demo HTML and the Irwell soundscape, kept unchanged in `original/`, with our code review beside it |

Start with `architecture/README.md`.
