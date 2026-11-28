# Chat le Tub

A cozy browser game about running a cat toilet-training academy (formerly Litter Legends; version 1 lives in /v1/). Take in client cats, read their behavior, move them from the litter box to the toilet one stage at a time, and graduate them before their owners' deadlines. Reach a 5-star rating to become a Litter Legend.

## Play

Open `index.html` in a browser, or play the hosted version on GitHub Pages once it's turned on (Settings → Pages → Deploy from branch → `main` / root).

## Files

| File | What it holds |
| --- | --- |
| `index.html` | Page layout |
| `css/style.css` | Look and feel: colors, fonts, layout |
| `js/config.js` | Tuning numbers, stages, personalities, upgrades, starter cats |
| `js/art.js` | Drawing for the cats and bathroom scenes |
| `js/game.js` | Game rules and saved state (no drawing) |
| `js/render.js` | Builds the screen from game state, handles clicks, runs the day clock |
| `art/` | Sprite images and scenery (for the art pass) |

Progress saves in the player's browser and the game pauses when the tab is closed.

## Working on the game

- `CLAUDE.md`: the working guide (rules, code map, how the game works today, workflow, open items). Read it first.
- `tests/run.sh`: Playwright checks for every layout and feature (`tests/run.sh notif litter` runs only those suites).
- `tools/tuning.js`: export / apply the tuning sheet (`tuning/parameters.csv`); `tuning/sounds.csv` is the sound log.
- Run `./bump-version.sh` before each commit.
