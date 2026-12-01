# Chat le Tub 3D (3D-v1)

A standalone fork of the V2 game (`v2/`, copied 2026-12-01) with its academy drawn in 3D. Live at `/3d/` once merged to `main`. It shares no files with V2: change it freely without touching V2.

- **What's in here:** V2's `index.html`, `css/`, `js/` and `img/`, copied as they were; the 3D code from the prototype on branch `claude/project-thread-m3h3gm` (`proto3d/game3d.js` → `js/game3d.js`, `proto3d/game3d.css` → `css/game3d.css`, three.js 0.170.0 in `js/vendor/`); and byte-identical copies of the sounds and music V2 plays, in `sounds/` and `music/`.
- **Loads nothing from outside `3d/`:** no `../v2/`, no `../sounds/`. Only Google Fonts comes from the web, as in V2.
- **Own save:** `localStorage['chat-le-tub-3d']` for the game and `chat-le-tub-3d-audio` for sound settings, so a V2 game on the same site is never touched (V2 uses `chat-le-tub-v2` and `litter-legends-audio`).
- **Own version stamp:** run `./3d/bump-version.sh` before each commit of 3D changes. It stamps only `3d/index.html`. The root `bump-version.sh` doesn't touch `3d/`.
- **How the 3D works:** the V2 game runs as it is (rules, menus, chat, shop, tutorial, sounds). `js/game3d.js` reads the game's state every frame and draws the academy with three.js; V2's own buttons stay on the page as invisible boxes moved over each 3D model, so taps work as in V2. `css/game3d.css` hides the 2D drawings (everything is scoped under `html.g3d`).
- **New sounds:** a sound Phill adds to the game must also be copied into `3d/sounds/` (byte-identical) for the 3D version to play it. Paths in `js/audio.js` here are `sounds/...` and `music/...`.
- **Tests:** the repo's suites run against this copy with `GAME_URL=http://localhost:8765/3d/index.html tests/run.sh` (not yet checked against the 3D layer).
