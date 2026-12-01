# 3D characters test (not part of the game)

A one-page prototype to see whether a 3D look could work for Chat le Tub later. It doesn't touch V1, V2 or anything live.

- `index.html`, `proto3d.css`, `cat3d.js`: the page (room, camera, behavior, buttons). Open `proto3d/index.html` from any local server (for example `python3 -m http.server` in the repo root).
- `characters3d.js`: the characters. Each is built in code from spheres, capsules and cones on the same skeleton, toon-shaded with plum outlines, then the still parts are baked into a few meshes so phones draw them quickly.
- `vendor/three.module.min.js`: three.js 0.170.0 (MIT, license beside it), kept in the repo so the page needs no internet and no build step.
- What it does: wanders, sits, hops into the litter box and onto the toilet, waves when tapped. Drag to spin the room, pinch or scroll to zoom, tap the floor to call the cat.

## Characters

Same size for all; build, fur and face follow the 2D looks on `/cast.html` and `/archetypes.html`, in V2 colors (pastel blues and whites, deep yellow accents, plum outlines).

- **Steady** (Mochi's build): medium build, antler-tufted ears, tabby marks on the forehead and back, calm round eyes, gold scarf.
- **Diva** (Princess): slim body under long fluffy fur, neck ruff, plume tail, sleepy lashed eyes, chin up, gold crown, pearl necklace.
- **Scaredy** (Biscuit): skinny, short smooth fur, big ears held out low, huge ringed eyes, worried brows, small frown, whiskers, tail tucked down around the feet.
- **Gremlin** (Gizmo): chunky, scruffy tufts, cream bib, one notched ear and one bent ear, a big gold eye and a small blue one, cross brows, snaggletooth, kinked tail.
- **Dog** in a cat costume: curly cream coat, floppy ears under a headband with pastel cat ears, wide black nose, tongue out (it pants), round glasses like Phill's 2D dog, pompom tail.

Switch with the buttons, or open with `?cat=steady|diva|scaredy|gremlin|dog` (`?skin=` works too). The first test's colors are still there: `?skin=leek`, `?skin=luna`, `?skin=mochi`. `?still` starts with wandering off.

## The academy in 3D, running the real game (`game.html`)

`proto3d/game.html` is the real V2 game (same rules, menus, chats, shop, tutorial, sounds) with its academy drawn in 3D. Open it from a local server in the repo root (`python3 -m http.server`, then `/proto3d/game.html`). It saves under its own key (`chat-le-tub-3d`), so it never touches a V2 save.

- How it works: `game.html` is a copy of `v2/index.html` with `<base href="../v2/">`, so it loads V2's own files unchanged. `game3d.js` reads the game's state every frame (cats on the floor and what they're doing, stalls and their stage, clients in line, dogs, litter piles, the treat ring) and draws it with three.js. V2's own buttons stay on the page as invisible boxes, moved over each 3D model every frame (`placeOverlays`), so tapping a cat, a client, a stall's sponge, a litter pile or a dog does exactly what it does in V2, and the bubbles (Shoo!, Treat?, Catch!, use bars) sit over the 3D cats. `game3d.css` hides the 2D drawings.
- Built in 3D: courtyard wall with the sign, door, lanterns, gold windows, wisteria and bunting; Paris street with buildings, trees and the Eiffel Tower; tiled floor, paw fence; all seven stall stages (box on the floor → stool → tall stool beside the toilet → box on the toilet → training seat → small hole → big hole), lid down, padlocked stalls, dirty litter with stink lines, use pips; rug, cushion, cat bed, cat tree, two plants; the seven cast cats (Princess, Leek, Gizmo, Mochi, Luna, Tofu, Biscuit), V1-coat cats for everyone else, the dog in a cat costume, Dave / blue shirt / cardigan and the other clients holding their cats.
- Cat behavior comes from V2: walking, hopping onto the box, using the litter (squat + bar), tail speed from readiness, ears flat when tense, eager hops, napping (eyes shut, z's), treat-rush runs, escapes, graduation spins, the selection ring and the twin glow.
- Camera: fits the whole academy on wide screens; on phones it fits the height and pans left/right (drag), following the cat V2's Follow locks onto and panning wherever V2 would pan. Drag to look around, pinch or scroll to zoom, ⟲ View resets.
- Known limits: the graduation and reunion ceremonies are still V2's 2D overlays; `game.html` must be re-copied if `v2/index.html` changes; checked only in headless Chromium with software rendering (about 10 fps there), not on a real phone.

## Room sandbox: shared stalls (`room.html`)

Phill, 2026-12-01: "give me the latest 3d map with an option to view a cat that walks in the room so I can see two cats interact with a room. Let me add stalls, remove stalls while seeing full map or while in room view."

- The academy from the 3D game on `main` (`3d/js/game3d.js`, its scene code copied into `room3d.js`), with its own simple simulation instead of the game's rules: cats get the urge to go, pick a stall, line up when it's taken, hop on, and wander off.
- **Full map** and **Room view** (a camera that follows one cat; ◀ ▶ pick the next cat) share one world. − / + add and remove cats (up to 8) and stalls (up to 12) in either view. Tap a stall to change its stage or clean it, or remove that one.
- **Rules** sheet: which stall a cat picks (nearest free / its own / shortest line), what it does when its stall is busy (wait / try another / come back later), who gets a free stall (first to arrive / first to head for it), how fast the need fills, how long a visit takes, give up after N s, skip dirty stalls, speed. The header counts visits, waits, longest wait, "beaten to it" and give-ups. Defaults are Claude's picks.
- Own save `chat-le-tub-room` (rules and stalls only). Loads `../v2/js/config.js` for `SCENE`, `ACADEMY`, `LITTER`.
- `HANDOFF.md` is the brief for Claude Code to port this into `3d/`, with the kinks found.
