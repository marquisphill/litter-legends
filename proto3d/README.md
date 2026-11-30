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
