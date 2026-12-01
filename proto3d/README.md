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

## Academy map + stage rooms (`academy.html`)

Phill, 2026-12-01: "I want the new map with the actual rooms." The Academy yard (seven numbered houses, one per training stage) and the inside of each house, from his two mocks, joined in one page so he can try several cats sharing a room's stalls before the new map and room view go into the 3D game.

- `academy-yard.js` (the yard, from the Academy Yard mock), `academy-room.js` (one stage room, from the Stage Room mock), `academy.js` (the rules, buttons and loop), `academy.html` + `academy.css`.
- **Map:** cats walk in through the gate, wander, and walk into their own stage's house when they need to go; they disappear from the map while inside. Tap a house to look inside it.
- **Room view:** the room's stalls, each the stage's fixture, in Phill's grid (5 = a square of 4 + one in front, 6 = two rows of 3, any number). The camera stays on the followed cat's stall, pans a little left and right, never zooms; more stalls zoom it out. Tap a cat's name below to follow it there.
- **Sharing:** every stall busy → the cat is blocked at the door and waits (or walks off and retries, in Rules). − / + add and remove stalls from either view (removing a busy stall bumps its cat), add and remove cats (up to 7), and change a cat's room.
- Own save `chat-le-tub-academy`. `window.__academy` for tests. Defaults are Claude's picks.
- `HANDOFF.md` is the brief for Claude Code to port this into `3d/`, with the kinks found.

## Room sandbox (`room.html`, superseded)

The first try at shared stalls, on the `3d/` courtyard. Phill said it was the wrong map; `academy.html` replaces it. Kept only for reference.
