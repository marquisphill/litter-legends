# 3D mocks (approved by Phill, 2026-11-30)

Three standalone three.js pages Phill approved as the look for the 3D game. **Port them into the 3D fork (`3d/`) without visual changes**: keep each builder function as it is (shapes, colors, sizes, animations). Each page loads three.js 0.170.0 from jsDelivr; the fork has its own copy in `3d/js/vendor/`.

- **`academy-yard-3d.html`** — the academy yard, the main 3D scene: seven numbered stage houses around the cobblestone path, grass play pen, fences, trees, props, the main gate and small gates. Gates and house doors open when tapped. Builders: `buildGround`, `buildPath`, `buildFence`, `buildHouse` / `buildHouses`, `buildMainGate`, `buildSmallGates`, `buildTrees`, `buildProps`, `buildBall`, `makeCat`, `makeAtlas`. Screenshots in `screenshots/` (desktop view, gates open).
- **`stage-room-3d.html`** — the inside of one stage room ("sandbox room view"): its stalls, the cats using them, and the camera pulling back as the room gets more stalls. A cat is blocked if every stall is busy. Builders: `buildRoom`, `buildStall`, `buildCat`.
- **`kitten-3d.html`** — a kitten next to a grown cat for size, and the drop-off person who brings it, with the drop-off animation. Color slots and presets: `KITTEN_COLORS` / `KITTEN_PRESETS` / `KITTEN_SLOTS` (kitten coats) and `PERSON_LOOK` / `PERSON_PRESETS` / `PERSON_SLOTS` (person looks). Builders: `buildKitten`, `buildPerson`, `buildCat`.

These files are reference copies: open them in a browser to see the approved look. Don't edit them; port from them.
