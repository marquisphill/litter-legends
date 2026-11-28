# Chat le Tub — working guide for Claude

Read this at the start of every session. It is the shared memory for this project: the owner's rules, how the code is laid out, how changes get tested and shipped, and what is still open. Keep it up to date (see the last section).

## What this is

A cozy browser game about running an academy that toilet-trains cats (formerly *Litter Legends*; the old version lives in `/v1/` and is not touched). Clients line up outside with their cats. You take them in, read each cat's behavior to guess when it's ready, press **Advance** to move it one stage closer to the toilet (7 stages), and graduate it before the owner's deadline. Graduations earn coins and stars. **Level 1** ends at 4 stalls + 5 stars; **Level 2 is not designed yet**.

The site is live on GitHub Pages from `main`. The owner is the game's designer and **the only person who makes its sounds and music**. Claude builds what the owner describes.

## The rules (this is what keeps the game on vision)

1. **Build exactly what is asked.** Don't invent mechanics, upgrades, rules, content, or limits the owner didn't ask for. Past drift that had to be ripped out: an 8-stall "wing" expansion, an Auto-flush upgrade, a "+30% learning" litter upgrade, a "no dogs before day 3" rule. If a new request contradicts something Claude invented earlier, remove the invented part and say so.
2. **When a rule is missing, ask.** If the request leaves open something that changes how the game plays, ask a short question before building that part (build the rest). If only a *number* is needed to make a described rule work, pick a modest default, put it in `js/config.js` with a short comment and on the tuning sheet, and say plainly in the reply that it was your choice and can be tuned.
3. **Sounds are the owner's.** Never generate, synthesize, or edit audio (no trimming, leveling, pitch, format conversion). Use the owner's files byte-identical. A moment that needs a sound but has no file gets a commented, silent slot in `SOUNDS` (`js/audio.js`), a `playSound('name')` call, and a row in `tuning/sounds.csv`. A sound may *borrow* an existing file only when the owner asked for that sound (say so in the sheet).
4. **The owner's computer is off limits** unless the owner explicitly says to grab files from it (through the device bridge / a shared Remote Control folder). Files can also come from the owner's Google Drive when they point you there.
5. **"Bug check" means report only.** List verified bugs (with how you verified them) and wait for approval before fixing. A "fix this" request means fix, test, and ship.
6. **One screen, no page scrolling, ever**, on every layout: desktop, phone slab, and foldables open and closed. The academy may scroll *inside* its own box on phones/foldables; the page never does.
7. **Ship when done.** Implement, test, run `./bump-version.sh`, commit, and push to `main` (and to any working branch the session requires). Don't ask before starting unless something is truly unclear.
8. **Keep replies short and plain.** Say what changed as the player sees it, list any choices you made (with numbers), and list open questions. Send screenshots for visual changes. Don't paste code.
9. **Messages that arrive mid-task are real requests.** Acknowledge each one, then do them all; check every one off in the final reply.

## Workflow for each change

1. Read the code involved before changing it (search, don't guess). Check `js/config.js` for existing numbers and objects.
2. Implement. Tuning numbers live in `js/config.js` with short comments. Game rules go in `js/game.js` (no DOM); anything on screen goes in `js/render.js` / `css/style.css`; drawings in `js/art.js`.
3. New tuning numbers: add a row in `tools/tuning.js` (the `add(...)` lists) and run `node tools/tuning.js export` to refresh `tuning/parameters.csv`.
4. New game moment that should make a sound: silent slot + call + `tuning/sounds.csv` row (rule 3).
5. Rules changed? Update the **How to play** text (`modalHTML` in `js/render.js`).
6. Saved-state shape changed? Add a migration in the load section at the bottom of `js/game.js` (see the `S.ups4` refund migration) so old saves keep working. Save key: `localStorage['litter-legends-v3']`.
7. Test (next section). Look at the screenshots yourself.
8. `./bump-version.sh` (stamps the CSS/JS links so browsers fetch fresh copies), commit with a message that describes what the player sees first and details after, push.

## Testing

- `tests/run.sh` runs every Playwright suite against a local server on port 8765 (about 25 minutes). `tests/run.sh notif litter` runs just those suites. Needs Node + Playwright and Chrome/Chromium (`CHROME=/path` to pick one). Screenshots go to `tests/shots/` (not committed).
- `tests/lib.js`: `open(size, {dsf, reduce, escapes})` opens a fresh game (sounds are recorded in `window._sounds` instead of played, idle escapes off unless `escapes:true`); `setup(page, {third, french, ...})` builds a standard mid-game state; `audit(page)` reports page scroll, overlapping pieces, and clipped/spilling elements.
- Sizes to check for anything visual: 1366×768, 1920×1080, 390×844, plus foldables — Z Fold 7 inner 750×730, cover 411×860, the 280×653 cover, fold portrait/landscape, and book/tabletop hinge postures (`tests/t_fold.js` emulates the hinge with CDP `displayFeature`; take hinge screenshots with CDP `Page.captureScreenshot`, because Playwright's screenshot drops the emulation).
- Write a new suite (`tests/t_<feature>.js`) for each new feature, add it to `tests/run.sh`, and run the related suites (or all of them) before pushing.
- Known audit noise: the client-message notification covers the top bar while it's showing (intended); the red unread badge on the phone Chat button sticks out of the corner (intended).

## Code map

No build step: plain JavaScript files sharing globals, loaded in this order by `index.html`: `js/config.js` → `js/art.js` → `js/audio.js` → `js/game.js` → `js/render.js`. Styles: `css/style.css`.

- **`js/config.js`** — every number and line of text. Main objects: `CFG` (clock, money, training, fees, deadlines, stalls), `STAGES`, `SIGNS` (readiness cues), `PERS` (personalities: weight, bias, noise, learning speed), `UPS` (the shop), `LITTER`, `DOG`, `TREAT_RUSH`, `LATE` (day 100 + Rush day), `ESCAPE`, `MOOD`, `PREP` (home practice), `TWIN`, `GOLD` (golden advice, veterans), `REPLY`, `FRENCH`, `MID` (the safe reply), plus all owner/cat/client lines, `STARTERS`, `NAMES`, `COATS`, `PEOPLE`.
- **`js/art.js`** — SVG drawing: one cat drawing per personality (`ARCH`), `DOG_ART` (dog in a cat costume), `personArt` (client holding their cat), `stallArt` (stall, litter, dirt), furniture. Each ear is a group `class="ear l|r"` holding the whole ear (inside included) so flattening works; tails are `class="tail"`.
- **`js/audio.js`** — `SOUNDS` (owner's files only; silent slots are commented out), music loop (starts a fresh copy every 940,800 samples, counted at the WAV's own sample rate read from its header); a sound marked `hushMusic` (star, escaped) silences the music until it ends (`hushMusic()`); a sound marked `duckSfx` (star) turns every other sound effect down to `SFX_DUCK` (config.js) while it plays, through the `sfxBus` gain; the button click plays on any `button[data-act]` press that made no sound of its own (`SOUND_CALLS`, end of render.js; cats/dogs on the floor excluded); `stopSound(name)` cuts a playing sound short with a 0.08 s fade (the treat-rush sound stops on Shoo or when you feed a cat in the circle).
- **`js/game.js`** — rules and saved state `S`, no DOM. `fresh`, `newOffer` (clients, twins, dogs, smell complaints), `accept` / `acceptDog`, `advance`, `graduate` / `releaseGraduate`, `nextDay` / `hourTick`, `reply` / `replyCore` (chat), `buy`, `litterDone`, `scrubLitter`, `dogScare`, `reunite`, `rushOffer` / `rushTry` / `rushStep`, `checkLevel`, save migrations at the bottom.
- **`js/render.js`** — everything on screen. `render()` rebuilds the static DOM only when its JSON `key` changes (**add any new state that affects the static DOM to that key**); `live()` refreshes numbers every tick; `frame()` moves the cats (A* over `GRID`), the litter bar, dogs, and the camera. Also: client-message notifications (`notify` / `sayOwner`), chat (`chatView`), door (`doorCard` / `doorStack` / `doorBar`), phone cat cards, graduation ceremony, star / Level 1 cards, treat rush, escapes, reunion, help text, and one click handler keyed on `data-act`.
- **`css/style.css`** — layout by media query, mirrored in `render.js` with `matchMedia`: `PHONE_Q` (phone slab), `SQUARE_Q` (Z Fold inner), fold portrait, book / tabletop hinge postures. Font: Fredoka.
- **`tools/tuning.js`** — `export` writes `tuning/parameters.csv` (every tunable number); `apply file.csv` writes the sheet's "New value" column back into `config.js` and verifies it. **`tuning/sounds.csv`** — the sound log (every game moment, its sound slot and file, who made it).

## The game today (what exists; numbers are in config.js)

- **Clock:** one game hour per `CFG.secPerHour` real seconds; pauses while the tab is hidden.
- **Training:** 7 stages. Real odds = confidence (capped); hidden from the player, shown through behavior (tail speed, ears, stall visits), bent by personality: Diva looks readier than she is, Scaredy looks worse, Gremlin is hard to read, Steady is honest. Treats boost confidence. A failed Advance costs cleanup coins and confidence and may slip a stage.
- **Clients:** 3 in line; fee + deadline per client; pay at graduation = fee + tip per day early + happy-owner bonus. Missed deadline: the owner takes the cat, −1 star point. Stars at the grad counts in `CFG.starAt`. The HUD's star ribbon (`starBar` in render.js, `#stars`) draws five gold stars (the next one fills up as points come in) and says how many more graduates the next star needs ("grads" where the box is narrow).
- **Practice cats Corner & Panela:** no deadline, free accidents, never caught by dogs, free stall when both graduate.
- **Shop — exactly three upgrades:** Treats (always in stock), New stall (up to 4), Cat whisperer (shows real odds). Cleaning litter is NOT a shop item (Phill, 2026-11-28). Level 1 complete at 4 stalls + 5 stars → "Level 2 is coming soon" card.
- **Litter:** a cat lingering at its own stall is using the litter (bar over its head); done → small confidence gain, shown through personality bias. Litter is dirty after `LITTER.dirtyAfter` uses: half the gain, stink lines, and new clients may smell it and lower their price by `LITTER.smellFeeCut`, the only effect: no complaint, not upset (more dirty stalls, more likely). A dirty stall shows a 🧽 button on its litter with the taps left; `LITTER.cleanTaps` (5) taps clean that stall, free (`scrubLitter` in game.js).
- **Chat:** reply chips + an always-safe reply; mood (friendly → cat learns slower but pays a bonus and the owner comes back; grumpy → learns faster); friendliness with clients still in line becomes home practice (the cat arrives ahead). A line client's chat has Take (when a stall is free) and Cancel contract. Gifts show as cards in the thread. Client messages slide down as a notification at the top of the screen; tap opens the chat.
- **Events and extras:** French clients (mix-ups, grand gift), twins + reunion (Reunite appears only after the player has seen BOTH owners bring up the lost twin in their open chat or asked them "About"; notifications alone don't count — `twinHeard`, `hearTwin()` in render.js), golden advice → veteran stay, treat rush (others run over; Shoo; a cat left waiting sulks), idle escapes (Catch!), dogs in cat costumes (chase client cats, −2 stages, Shoo ×3; one always comes while practice cats are in), lid left down / litter tracked on the floor, day 100 late game and Rush day every 100 days.
- **Layouts:** desktop panel; phone slab (swipe the academy, Cats / Door / Shop tabs, stacked cat cards, full-screen chat); Z Fold inner (door page in the right column); fold portrait; book and tabletop postures. Camera Follow (🎯) only where the academy scrolls.

## Open items (update every session)

- **Bugs reported, waiting for the owner's OK to fix:** (1) a French owner's "bad" mix-up on the deadline can still raise a cat's days, but only up to the 3-day floor `REPLY.minDays` (Phill set it 12 → 3 on 2026-11-28; before that it pushed most 7–14-day deadlines up to 12); (2) the treat-rush demand timer keeps running while the tab is hidden, so the cat sulks the moment you return; (3) unread dots on the desktop cat-picker chips are clipped at the top; (4) reloading mid-Rush loses the stage-ups that hadn't landed (the Rush is already spent); (5) the "What happened" log keeps only the last 8 events.
- **Param sheets:** the game is on **Param - v3** (Drive folder "Chat Le Tub", made 2026-11-28 from `tuning/parameters.csv` after v2 was applied and litter cleaning moved to taps; REPLY.minDays later set to 3 on it too). Its Value column matches the game; Phill fills *New value* for the next round. Next sheet is v4. Lesson from v2: Phill typed changes into *Value* instead of *New value*, so also compare Value against the repo and treat a difference as a requested change (say so). Open from v2: `FRENCH.badFeePct` is [0.15, 0.1] (min above max; works as a 10–15% cut).
- **Level 2:** not designed. Don't build anything for it until the owner describes it.
- **Sounds waiting for the owner's files** (silent slots): level, litterdone, poof, gift, woof, dogcatch, litterchange (the 5th cleaning tap; it also plays the scoop); plus moments with no slot — see `tuning/sounds.csv`. The owner's copy of the sound log is the "SOUND LOG" sheet in the Drive folder "Chat Le Tub"; rows marked ADDED TO FOLDER mean the file is in the shared sound folder and should go into the game. In the folder, "Next stage (success)", "Not ready", "advance_fail", "Graduated animation" and "Phone vibrate" look like the unedited originals of the five edited files; they aren't swapped in until the log marks them. Five files were edited before the byte-identical rule (advance_up, not_ready, advance_back, graduate, client_talk); swap in the originals when the owner provides them.

When a session ends, update this file: new systems in the map and "game today", new open items, removed items that got done.
