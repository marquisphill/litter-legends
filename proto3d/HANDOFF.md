# Handoff: room view + shared stalls (for Claude Code)

Phill: tell Claude Code "Read `proto3d/HANDOFF.md` on branch `claude/project-thread-m3h3gm` and implement it."

Claude Code: this file is your brief. Read all of it before you change anything.

## What this is

A sandbox page that tests one new idea for the 3D game: **several cats share the stalls**. Cats get the urge to go, pick a stall, line up when it's taken, and hop on when it's their turn. Phill uses it to find kinks before the idea goes into the real 3D game.

It has two ways to look at the same academy:

- **Full map:** the whole courtyard, framed like the 3D game on `main`.
- **Room view:** a low camera that follows one cat around the room.

It is a **reference, not code to paste.** Port the behavior into the real 3D game in `3d/`. Don't copy `proto3d/room3d.js` into it.

## Where it is

- Branch: `claude/project-thread-m3h3gm` (not merged; never merge it into `main` yourself)
- `proto3d/room.html`: the page, its buttons and the Rules sheet
- `proto3d/room3d.js`: everything that runs. The scene code at the top is a copy of `3d/js/game3d.js` from `main` (2026-12-01): renderer, materials, Paris street, wall, floor, fence, furniture, stall fixtures, cats, clients. The sandbox's own code starts at the comment `the rules Phill can change`.
- `proto3d/room.css`: styles for the page
- It loads `../v2/js/config.js` for `SCENE`, `ACADEMY` and `LITTER`. `room.html` also defines `walkMaxY` and `sceneM()` (V2's desktop numbers), because the copied furniture code needs them.
- Own save: `localStorage['chat-le-tub-room']`. It keeps only the rules and the stalls, not the cats.
- To try it, serve the repo root (for example `python3 -m http.server 8799`) and open `/proto3d/room.html`. `window.__room` exposes the state for tests.

## How the pieces fit

**One world, two cameras.** The map and the room view draw the same scene, cats and stalls. Switching views changes only the camera (`placeCamera`, `resize`). A stall added or removed in either view changes the one shared list `ST`.

- Map camera: the same fit as `3d/js/game3d.js` (`fitDistance`, and `camera.setViewOffset` to frame the academy in the open window `#hole` between the bars). On phones (aspect < 1.25) it shows about half the courtyard's width (`NARROW_SHOW = 0.5`) and pans to the picked cat, or to the middle of the cats when none is picked.
- Room camera: orbits the followed cat (the picked one, else the first). Drag to turn, pinch or wheel to zoom. It stays inside the courtyard, rises when pushed against the street wall, and hides any cat or client within reach of the lens.

**Stalls** (`ST`, each `{ id, stage, uses, occ, line }`):

- `stage` picks the fixture (the same 7 as the game: box on the floor up to the training seat with a big hole).
- `uses` counts visits. At `LITTER.dirtyAfter` (2) it is dirty: stink lines, and the Clean button resets it.
- `occ` is the cat on it, or the cat that has claimed it.
- `line` is the queue, in order.
- Stalls spread evenly along the front wall (`stallSpots`). The cat walks to the stall's approach point by the fence (`approach`), then hops onto the seat (`hopUp` / `hopDown`, 0.45 s).

**Cats** (`cats`, from `addCat`): walk in from the door, wander, and get a need that rises over about `R.needSec` seconds (each cat a bit faster or slower). At need ≥ 1 they look for a stall. States: `enter → idle/walk → seek → (queue) → hopup → use → hopdown → idle/walk`, or `leave` when sent out.

**The rules** are all in `decide`, `joinLine`, `arrive` and the `queue` case of `tickCat`. Each one maps to a choice in the Rules sheet (`R`):

- `pick`: which stall a cat heads for. `nearest` = the closest free one, else the least busy. `own` = its own stall, like the game today (one cat per stall). `shortest` = the shortest line.
- `busy`: what a cat does when its stall is taken. `wait` = line up. `other` = switch to any free stall, else wait. `later` = walk off and try again in 6 s.
- `claim`: who gets a free stall. `arrive` = whoever reaches it first (the other one is "beaten to it" and lines up). `decide` = the first cat to head for it reserves it.
- `needSec`, `useSec`, `giveUp` (leave the line after N s; 0 = never), `skipDirty` (won't use a dirty stall), `speed`.
- Removing a stall (`removeStall`) hops its user down and makes every cat that was heading for it or waiting at it choose again.

**Counts in the header** (`stats`): visits, waits, longest wait, beaten to it, gave up.

## Defaults (all Claude's picks, nothing Phill has set)

Nearest free stall, wait in line, first to arrive gets it. Need fills in 20 s, a visit takes 5 s, never give up, dirty stalls still used. Up to 8 cats and 12 stalls. Retry after 6 s. It starts with 1 stall, Leek inside and Princess walking in, so the two of them compete for it right away.

## Kinks found (fix or ask before porting)

1. **The game has one cat per stall.** In V2 and `3d/`, a stall *is* a contract cat's slot (`S.slots[i].cat`). Sharing stalls changes that: what limits how many cats you can take, what a stall's fixture shows when cats at different stages share it, and whether Advance still belongs to a stall or only to a cat. **Phill hasn't decided these. Ask him before changing `game.js`.**
2. Labels overlap when cats bunch up (name, state and need bar over each cat).
3. Cats can overlap for a moment near a line. The push-apart (`spread`) is soft and skips cats on a seat.
4. Furniture blocking is approximate: a padded box around each piece on a 0.2 grid. Cats can clip a corner.
5. With `claim = decide`, a far cat can reserve a stall while a nearer cat stands next to it and waits.
6. Removing a stall while a cat is mid-hop drops it back to the floor at once (no animation).
7. With one stall it gets dirty after only 2 visits (`LITTER.dirtyAfter`), so the stink shows almost at once.
8. In the room view, furniture between the camera and the cat can fill the front of the screen. Only cats and clients are hidden near the lens.
9. Frame rate was 10 to 16 fps in headless software rendering. It wasn't checked on a real phone or GPU.

## How to port it into the real game

1. Work on a branch. Don't touch `v1/` (the site root) or `v2/`. Keep the 3D save key `chat-le-tub-3d`. Run `./3d/bump-version.sh` before committing 3D changes.
2. Before you build, ask Phill the open rules: kink 1, and which of the `pick` / `busy` / `claim` options he wants, or whether he wants them as settings. Put any number he leaves to you in `3d/js/config.js` with a comment, and say it was your pick.
3. **Rules go in `3d/js/game.js`** (no DOM): stall queues, claiming, need, uses. Save-shape changes get a migration at the bottom, like the others there.
4. **Drawing goes in `3d/js/game3d.js`:** walking to a stall, lining up, hopping on and off, waiting poses (sit, tense, fidget). Reuse its scene code. It already has the same fixtures, cats and camera this sandbox copied.
5. **Room view:** add it as a second camera mode in `3d/js/game3d.js` beside the map, using `placeCamera` here as the reference (orbit the selected cat, keep it inside the courtyard, rise at the wall, hide what's near the lens). V2's buttons still need their invisible boxes over the 3D models in both views.
6. Add or remove stalls only through the game's own shop and levels (`buy`, `LEVELS`). The +/− stall buttons here are for testing only, unless Phill asks for them in the game.
7. Sounds are Phill's. A new moment that needs a sound (say, a cat lining up) gets a silent slot in `SOUNDS`, a `playSound` call and a row in `tuning/sounds.csv`. Never make or edit audio.
8. Test at phone and desktop sizes, look at the screenshots yourself, and tell Phill plainly what changed, what was tested and what wasn't.
