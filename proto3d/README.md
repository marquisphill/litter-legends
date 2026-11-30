# 3D cat test (not part of the game)

A one-page prototype to see whether a 3D look could work for Chat le Tub later. It doesn't touch V1, V2 or anything live.

- `index.html`, `proto3d.css`, `cat3d.js`: the page. Open `proto3d/index.html` from any local server (for example `python3 -m http.server` in the repo root).
- `vendor/three.module.min.js`: three.js 0.170.0 (MIT, license beside it), kept in the repo so the page needs no internet and no build step.
- The cat is built in code from spheres, capsules and cones, toon-shaded with dark outlines. Three color sets stand in for Leek, Luna and Mochi.
- What it does: wanders, sits, hops into the litter box and onto the toilet, waves when tapped. Drag to spin the room, pinch or scroll to zoom, tap the floor to call the cat.
- `?skin=luna` or `?skin=mochi` picks a cat; `?still` starts with wandering off.
