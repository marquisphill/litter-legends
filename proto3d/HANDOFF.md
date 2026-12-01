# Handoff: Academy map + stage rooms (for Claude Code)

Phill: tell Claude Code "Read `proto3d/HANDOFF.md` on branch `claude/project-thread-m3h3gm` and implement it."

Claude Code: this file is your brief. Read all of it before you change anything. Phill already told you new 3D assets were coming. These are them: the **Academy yard map** and the **stage room view**, joined in one working test page.

## What this is

A test page (`proto3d/academy.html`) for the new 3D academy:

- **Map:** the Academy yard. Seven numbered houses around a cobbled path, one house per training stage (house 1 = box on the floor, house 7 = training seat with a big hole). Cats walk in through the front gate, wander the lawn, and walk into their own stage's house when they need to go.
- **Room view:** the inside of one house. It has as many stalls as that room has, each the stage's own fixture. A cat that goes inside disappears from the map; in the room it walks in, hops onto a free stall, sits, hops down and walks out.
- **Sharing:** several cats at the same stage share that room's stalls. If every stall is busy, the cat is **blocked at the door** (for now it waits there with a tense pose; Phill hasn't picked the real consequence yet).

It is a **reference, not code to paste.** Port the behavior into the real 3D game in `3d/`. Don't copy the `proto3d/academy*.js` files into it wholesale.

## Phill's rules for the room view (his words, 2026-12-01)

- Each room has the proper stage litter or toilet per its room number.
- When cats use the litter, they disappear inside the room. If the player taps the cat from the panel, they see the cat sitting on the toilet/litter.
- The player can't zoom in or out any more, only pan a little left and right, with the cat fixed as the center point.
- Each stage room has as many stalls as the upgrades the player made. Stalls are simple: just the toilet or litter.
- If a cat tries to go in and the only toilet is in use, the cat is blocked from going inside.
- **Decided (Phill, 2026-12-01):** "Yes, one room for all cats in that stage. If not enough stalls, cat can't enter and gets frustrated and looses a ding, 1 of 3. When 3rd ding is lost they go back a stage. Claude has rules for this already." So a stall belongs to a stage room shared by every cat at that stage, and being blocked costs the cat one of its 3 dings; losing the 3rd sends it back one stage. Phill says you (Claude Code) already have the ding rules: use yours. This repo has no ding code yet, so if you can't find them, ask him.
- As stalls are added, the camera zooms out. 5 stalls: 4 in a square and one in front. 6: two rows of 3. Any number of stalls ("a warehouse of stalls").

## Where it is

- Branch: `claude/project-thread-m3h3gm` (not merged; never merge it into `main` yourself).
- `proto3d/academy.html` + `academy.css`: the page, its buttons and the Rules sheet.
- `proto3d/academy-yard.js`: the yard map. Copied from Phill's **Academy Yard** mock (claude.ai artifact, 2026-12-01), with the mock's ball and lawn cat removed. New code at the end: door points, the queue spots at each door, walking with push-apart and a keep-right sidestep, cats on the map (`syncYardCats`), taps on houses and gates, sizing to the open window.
- `proto3d/academy-room.js`: one stage room. Copied from Phill's **Stage Room** mock (claude.ai artifact, 2026-12-01): the room, the 7 fixtures, the stall grid (`layoutStalls`), the cat rig (`buildCat`, `poseCat`, `LOOKS`) and its camera. New code at the end: stall order (stall 1 is the middle one), framing on one stall (`frameOn`), cats walking in, hopping on and off (`syncRoomCats`), pan-only input, sizing.
- `proto3d/academy.js`: the rules (need, walking to the house, claiming a stall, being blocked, the line at the door), the buttons, labels and the loop. Every rule lives here.
- `proto3d/vendor/three.module.min.js`: three.js r170, the same file `3d/` uses.
- Own save: `localStorage['chat-le-tub-academy']` (rules, stalls per room, the cats and their stages).
- To try it, serve the repo root (`python3 -m http.server 8799`) and open `/proto3d/academy.html`. `window.__academy` exposes the state and the actions for tests.
- Superseded: `proto3d/room.html`, `room3d.js`, `room.css` (the first sandbox on the old courtyard; Phill said it was the wrong map). Ignore them.

## How the pieces fit

**One renderer, two scenes.** The yard and the room are separate three.js scenes with their own cameras; only the one on screen renders each frame. The same cat rig draws a cat in both (scaled to `YARD_CAT` 0.55 on the map). Switching views never changes the rules state.

**Rooms** (`rooms[0..6]`, one per stage): `{ stalls, occ: [cat id or null], queue: [cat ids] }`.

**Cats** (`cats`): `look`, `name`, `stage` (0–6, picks the room), `need` (fills to 1 over about `R.needSec`), and a state:

`arrive → roam → toRoom → (at the door) → goIn | queue | retry → claimed → goIn → inside → goOut → roam`

Inside has phases `in → hopup → use → hopdown → out` (`ROOM_TIMES`: walk in 2.4 s, hop 0.5 s, use `R.useSec`, hop 0.5 s, walk out 2.4 s).

**The rules** (all in `academy.js`):

- `goToRoom`: need ≥ 1 sends the cat to its house's door.
- `arriveDoor`: a free stall → claim it and go in. None free → **blocked** (counted, a flash says so), then `R.blocked`: `wait` = queue at the door (`queueSpot`, one behind another), `retry` = walk off and come back after 8 s.
- `freeStall` runs at the end of `hopdown`. The first cat in that room's line claims the stall and walks in.
- `addStall` / `rmStall` (minimum 1). Removing the last stall while a cat is using or heading for it **bumps** that cat: it comes out still needing to go and tries again.
- `setStage` (the ◀ ▶ on a picked cat) moves a cat to another room; if it's inside, the move waits until it comes out.

**Room camera:** fixed on the followed cat's stall (or the first busy stall); drag swings it a little left and right, no zoom. Adding stalls zooms out to keep every stall in view; the room grows at once and shrinks 1.4 s after a removal, so cats never stand in a wall.

**Map camera:** the whole yard, centered in the open window between the top bar and the dock; drag, pinch and wheel move and zoom it (the mock's controls). Tapping a house opens its room.

## Defaults (all Claude's picks, nothing Phill has set)

1 stall per room. A cat needs to go about every 25 s, sits 6 s. Blocked cats wait at the door (or retry after 8 s). Walk speed 1.1 units/s. Up to 7 cats, 5 at the start: Leek, Princess and Mochi all at stage 4 so they compete for Room 4's stall right away, plus Luna (Room 1) and Biscuit (Room 6); Gizmo (Room 2) and Tofu (Room 7) can be added. Speed 1×–4×.

## Kinks found (fix or ask before porting)

1. **Shared rooms replace one cat per stall (decided).** In V2 and `3d/` today, a stall *is* a contract cat's slot (`S.slots[i].cat`) and its fixture follows that cat's stage. Phill decided a stall now belongs to a stage room that every cat at that stage shares. Still open, ask him: what limits how many cats you can take in once stalls aren't slots, which room a bought stall goes to, and whether Advance moves a cat to the next room's line.
2. **Blocked costs a ding (decided).** A cat that can't get in loses 1 of its 3 dings; losing the 3rd sends it back a stage. This test page doesn't have dings: a blocked cat only waits at the door (or retries) and is counted. Use your existing ding rules for how dings show, refill and reset.
3. Removing a busy stall bumps its cat out of the room without an animation (it vanishes from the room view and reappears at the door). Removing always takes the last stall, even if another one is free.
4. Name tags and house badges overlap when cats bunch up.
5. In big rooms a cat walking along a row can pass through a stall for a moment.
6. Cats can still squeeze past each other near the queue; the push-apart is soft.
7. On a phone held upright, a one-stall room is framed so close that the room's sign hides under the top bar, and a 4-stall room looks small.
8. Frame rate was 3 to 12 fps in headless software rendering. It wasn't checked on a real phone or GPU.

## How to port it into the real game

1. Work on a branch. Don't touch `v1/` (the site root) or `v2/`. Keep the 3D save key `chat-le-tub-3d`. Run `./3d/bump-version.sh` before committing 3D changes.
2. Before you build, ask Phill what kink 1 still leaves open. Put any number he leaves to you in `3d/js/config.js` with a comment, and say it was your pick.
3. **Rules go in `3d/js/game.js`** (no DOM): rooms per stage, stalls per room, need, claiming, the line, blocked (a lost ding; 3rd ding = back a stage), bump. Save-shape changes get a migration at the bottom, like the others there.
4. **Drawing goes in `3d/js/game3d.js`:** replace the courtyard with the yard map, add the room view as a second mode beside it, and reuse the rig, fixtures and stall layout from the two mock files. V2's buttons still need their invisible boxes over the 3D models in both views.
5. The cat panel's tap opens the room view on that cat (Phill's rule). Tapping a house can open its room too.
6. Add stalls only through the game's own shop and levels (`buy`, `LEVELS`). The + / − stall buttons, cat buttons and stage ◀ ▶ here are for testing only, unless Phill asks for them in the game.
7. Sounds are Phill's. A new moment that needs a sound (a cat blocked at the door, a cat walking into a house) gets a silent slot in `SOUNDS`, a `playSound` call and a row in `tuning/sounds.csv`. Never make or edit audio.
8. Test at phone and desktop sizes, look at the screenshots yourself, and tell Phill plainly what changed, what was tested and what wasn't.
