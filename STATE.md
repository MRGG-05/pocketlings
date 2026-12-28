# STATE.md

## GIT

**Repo:** `https://github.com/MRGG-05/pocketlings.git`

**Base Branch:** `arena_dev` at `25259570d56b018b007057fef2f1cb4a278e106c`

**Session Branch:** `arena_dev_claude-A8`

**Last Successful Commit:** `871d5794645fd8c2bd9133ab937dffcaf46019da`

**Remote:** `origin`

**Pull Request:** Not opened. Target the base branch `arena_dev`. Stop for review unless merging is authorized.

## TASK DESCRIPTION

**Session Number:** 1

**Goal:** Build "Pocketlings", an original 3D creature-collecting game in the browser in a Pokemon-like art style: Next.js App Router, Three.js renderer with WebGPU and automatic WebGL fallback, PostgreSQL persistence via Drizzle ORM. All characters, creatures, names and art are original.

**Scope and exclusions:** In scope: 3D overworld (meadows, canyons, mountains, forests, rivers/lakes/sea, deserts, volcano, villages, lighthouse), dynamic weather and seasons, day/night cycle, graphics settings, creature encounters, turn-based battles, catching, party, DB save/load, documentation set (README, CLAUDE, DESIGN, TODO, HANDOFF). Out of scope: multiplayer, copied third-party characters or assets, real ray tracing (listed in TODO).

**Acceptance criteria:** `/` shows a playable 3D world. WASD moves the trainer. All biomes and landmarks are visible. Encounters open a battle, catching works, progress saves to Postgres and reloads. Docs are updated.

**Required checks:** `npx next typegen`, `npm exec tsc -- --noEmit`, `npm run build`, `build_and_start` (healthcheck `/api/health`).

## TODO PROGRESS LIST

1. [x] *Part 1: Repository and planning*
   - [x] *1A: Import scaffold, three.js dependency and planning state*
2. [ ] *Part 2: 3D world*
   - [x] *2A: Renderer, biomes, terrain and landmarks*
   - [ ] *2B: Weather, seasons, day/night and graphics settings*
3. [ ] *Part 3: Gameplay*
   - [ ] *3A: Player movement, encounters and creature data*
   - [ ] *3B: Turn-based battle, catching and party*
4. [ ] *Part 4: Persistence and UI*
   - [ ] *4A: Drizzle schema, save API and menus*
5. [ ] *Part 5: Documentation and release*
   - [ ] *5A: Docs, final validation and handoff*

## DETAILS

### CURRENT PART/STEP

**Step:** 2B

**Status:** `PENDING_CHECKS`

Added weather (clear, cloudy, rain, winter snow), a clouds layer, rain and snow particles, seasons with canopy and terrain tint, a day/night cycle with sun, sky, fog and night lights, wet-ground response, and a control panel with environment and graphics settings. Remaining proof: commit pushed, remote SHA equals HEAD, typegen, tsc and build pass on that SHA.

### NEXT STEP

Push 2B, verify the remote SHA, run the checks, then write a state-only receipt before starting 3A.

### LAST CHANGES

#### FILES

- **`src/game/environment.ts`** (2B): Time of day, sun/sky/fog, weather, clouds, rain/snow, seasons, wetness.
- **`src/game/settings.ts`** (2B): Quality presets plus season/weather types, labels and localStorage persistence.
- **`src/game/engine.ts`** (2B): Delegates environment; runtime `applySettings`, weather/season/time setters.
- **`src/components/ControlPanel.tsx`** (2B): Environment controls (weather, season, time, speed) and graphics settings.
- **`src/components/PocketlingsGame.tsx`** (2B): Wires the control panel and shows time, season and weather.
- **`STATE.md`** (2B): Task, recovery point and checks.

#### COMPLETED STEPS

- **1A** (`5948580633b574d2b28f8125d1ae61c8fdbf2061`): Scaffold, three.js dependency and planning state.
- **2A** (`871d5794645fd8c2bd9133ab937dffcaf46019da`): WebGPU/WebGL renderer, biome terrain, water, props, villages and lighthouse.

### CHECKS

| UTC | Step | Commit | Command or procedure | Result | Evidence |
|---|---|---|---|---|---|
| 2026-12-28T19:04:55Z | 1A | `5948580633b574d2b28f8125d1ae61c8fdbf2061` | Remote SHA check, `npx next typegen`, `tsc --noEmit`, `npm run build` | PASS | Remote SHA equals local HEAD; tsc exit 0; build ok. |
| 2026-12-28T19:04:55Z | 2A | `871d5794645fd8c2bd9133ab937dffcaf46019da` | Remote SHA check, `npx next typegen`, `tsc --noEmit`, `npm run build` | PASS | Remote SHA equals local HEAD; tsc exit 0; build ok. Browser render not checked. |
| 2026-12-28T19:04:55Z | 2B | `THIS` | `tsc --noEmit` before commit; remote SHA check; `npx next typegen`; `tsc --noEmit`; `npm run build` on the pushed SHA | PENDING | Run after remote SHA verification. |

## PROBLEMS/LIMITS

- The push token is passed per command and never written to `.git/config` or to this file.
- WebGPU cannot be verified in the headless sandbox. The WebGL fallback path is the verified one, and only by build and typecheck so far.
- Terrain grain texture is procedural pixel noise, not a photographic HDRI or PBR texture set yet (see TODO).
- Wetness is global (terrain roughness and darkening). Per-puddle reflections and god rays are not implemented yet (see TODO).

## COMMITS

- **`THIS`:** 2B: weather, seasons, day/night cycle, environment control panel and graphics settings
- **`97b4c2330735c923a9a79a15707824903f84d98e`:** 2A receipt: state-only record of the verified checks for `871d5794645fd8c2bd9133ab937dffcaf46019da`
- **`871d5794645fd8c2bd9133ab937dffcaf46019da`:** 2A: WebGPU/WebGL renderer, biome terrain, water, props, villages and lighthouse
- **`17a37b0ead0a98a691d1f6b5c185f9a3582be182`:** 1A receipt: state-only record of the verified checks for `5948580633b574d2b28f8125d1ae61c8fdbf2061`
- **`5948580633b574d2b28f8125d1ae61c8fdbf2061`:** 1A: import scaffold, three.js dependency and planning state
- **`25259570d56b018b007057fef2f1cb4a278e106c`:** Base `arena_dev` (starting point, not a task commit)
