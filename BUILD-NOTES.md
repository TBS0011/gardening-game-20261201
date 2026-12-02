# Sunpatch Garden — build notes

A 2D canvas gardening game built for make.fun competition
`best-gardening-game-20261201-2200` ($100, top 50, fee-free).
Built from the competition starter skeleton; the game, art, and rules are original.

## How it plays

You are the gardener of a 6×3 bed garden (18 plots) for 28 days — 4 seasons × 7 days.
Plant seeds, water the beds, pull weeds, harvest, and sell for coins. The season's
favourite crop sells for double, so what you plant and when you plant it is a real
choice.

- **Crops** (mature days / water need per night / seed price / sell price / favourite season):
  - Radish — 2 days, 1 water, $2 seed, $5, Winter 2×
  - Lettuce — 3 days, 1 water, $3 seed, $8, Spring 2×
  - Tomato — 4 days, 2 water, $4 seed, $12, Summer 2×
  - Pumpkin — 5 days, 2 water, $6 seed, $20, Autumn 2×
- **Water** — moisture 0–3 per plot. A crop grows one stage a night only if the plot's
  moisture is at least its water need; moisture is spent overnight. Watering adds 2.
  Rain (18% of days) waters everything +2 for free.
- **Soil** — fertility 0–2 per plot. Heavy feeders (tomato, pumpkin) spend 1 fertility
  on harvest; light feeders spend 0. An empty plot recovers +1 fertility a night.
  A spent bed must lie fallow or it will not grow.
- **Weeds** — 28% chance a new weed appears each night (max 3). A weedy plot does not
  grow; clear it with the Harvest tool.
- **Weather** — sunny / cloudy / rainy, rolled each night from a seeded RNG
  (deterministic per seed; `?seed=N` fixes the run).
- Start: $30 and seeds [3, 2, 1, 0]. Best score is kept in localStorage.

## Controls

- Arrows / WASD — move the cursor. Mouse click — move the cursor / press a button.
- `1–4` — pick a seed (radish / lettuce / tomato / pumpkin); click a seed row to pick.
- `5` — watering can, `6` — harvest tool (also clickable tool buttons).
- `Space` — use the current tool on the cursor's bed.
- `B` — buy one seed of the selected kind (click a Buy button).
- `N` — end the day (click End Day). `P` — pause. `R` — restart from the end screen.

## Files

- `game/index.html` — canvas + loader only; all art is drawn in code, no external
  assets, no network requests.
- `game/src/config.js` — crops, grid, prices, seasons, tuning constants.
- `game/src/random.js` — seeded mulberry32 RNG.
- `game/src/world.js` — state, planting / watering / harvesting / weeds / seasons.
- `game/src/input.js` — keyboard + mouse, queued cursor steps, button hit-testing.
- `game/src/render.js` — all drawing: beds, crops at 4 stages, gardener with watering
  can, HUD, season calendar, toasts, title / pause / game-over panels.
- `game/src/shots.js` — deterministic autopilot that plays whole days (used by the
  screenshot scenes) and the scene staging.
- `game/src/main.js` — game loop, screens, `?shot=<name>` scene mode, `window.__garden`
  debug handle and `window.__shotReady` flag.
- `main.ts` — copies `game/` + `screenshots/` to the output dir and writes
  `dossier.json` via `vendor/makefun-game.ts` `buildDossier` (unchanged from the kit).
- `serve.ts` — static dev server for local testing.
- `shots.json` — the 4 screenshot scenes (cover / sprout / harvest / autumn).

## Verification (2026-12-02, headless Chromium, Playwright build)

- `node --check` passes on all 7 `game/src/*.js` files.
- **Interactive play-test** (CDP-driven, real keys and clicks): title → Space → play;
  plant lettuce, move right, plant tomato, water (moisture 1→3); 2 days of growth
  (unwatered lettuce stalls at stage 1, watered tomato grows — moisture rule works);
  buy a radish seed ($20→$18); plant + water + 3 days → radish mature (stage 2);
  harvest → +$5 (coins $18→$23, basket 1 radish); pause/resume; click a plot (cursor
  moves); click End Day (day advances); run to day 28 → "Season's End" panel with
  final coins, harvested count, earned total, best score. **Zero console errors,
  zero failed requests, zero network requests.**
- **Bug found and fixed during testing**: `input.takeMoves()` returned the same
  array it then emptied, so arrow keys never moved the cursor. Fixed with
  `moves.splice(0, moves.length)`; re-tested — cursor moves correctly.
- **Balance fixes during testing**: fertility now recovers 1/night (was 2 nights) and
  harvest cost is per-crop `feed` (radish/lettuce 0, tomato/pumpkin 1); autopilot
  rotates crops evenly and skips 0-fertility beds; start coins $20→$30 so day one
  can fill most beds; gardener drawn at the left of the bed so the crop stays visible.
- **Screenshots** (real renders in headless Chromium, 1280×800, JPEG, each ≤256 KiB):
  1. `1-cover.jpg` (109,326 B) — day 10, Summer, $252, 18 beds planted, gardener
     mid-watering with droplets, seed + harvest inventory, season calendar.
  2. `2-sprout.jpg` (111,129 B) — day 3, Spring, $0, young plants at several stages
     across all rows, first radishes/tomatoes ripening.
  3. `3-harvest.jpg` (112,256 B) — day 13, Summer, $433, full garden, basket
     9 radish / 15 lettuce / 10 tomato / 12 pumpkin.
  4. `4-autumn.jpg` (108,956 B) — day 18, Autumn, $666, golden autumn palette,
     pumpkins at the $40 (2×) price, basket 11 / 26 / 10 / 18.
- **Dossier**: `MAKEFUN_OUTPUT_DIR=/tmp/garden-out node main.ts` writes
  `dossier.json` (schema `makefun/dossier/v1`, cover index 0, 4 embedded images with
  matching sha256, source outline of all 8 game files). Output copies `game/` +
  `screenshots/` alongside it.
- **Limits**: `game/` is 8 files / 52,163 bytes (limit 993 items / 48 MiB).
  Screenshots are 1280×800, each 109–112 KiB (limit long side ≤1280, short side ≥480,
  each ≤256 KiB). No external URLs anywhere in `game/`.

## Run it

```
node serve.ts --port 8901        # then open http://localhost:8901/
MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```
