# STATE.md

## GIT

**Repo:** `https://github.com/MRGG-05/pocketlings.git`

**Base Branch:** `arena_dev` at `25259570d56b018b007057fef2f1cb4a278e106c`

**Session Branch:** `arena_dev_claude-A8`

**Last Successful Commit:** `5948580633b574d2b28f8125d1ae61c8fdbf2061`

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
   - [ ] *2A: Renderer, biomes, terrain and landmarks*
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

**Step:** 2A

**Status:** `PENDING_CHECKS`

Wrote the WebGPU/WebGL renderer, seeded biome terrain (meadows, forest, mountains, canyon, desert, volcano, beach, lake, river, sea), instanced props (trees, flowers, rocks, cacti), villages, Harbor Bay, the Gull Point lighthouse and the Ember Peak lava glow. Remaining proof: commit pushed, remote SHA equals HEAD, typegen, tsc and build pass on that SHA.

### NEXT STEP

Push 2A, verify the remote SHA, run the checks, then write a state-only receipt before starting 2B.

### LAST CHANGES

#### FILES

- **`src/game/noise.ts`** (2A): Seeded hash, value noise, fBm, smoothstep, PRNG.
- **`src/game/world.ts`** (2A): Biome masks, height function, landmarks, river/canyon paths.
- **`src/game/terrain.ts`** (2A): Heightfield mesh with per-vertex biome blending, detail/bump texture, water meshes.
- **`src/game/props.ts`** (2A): Instanced trees, flowers, rocks, cacti; villages, city, lighthouse, lava glow.
- **`src/game/settings.ts`** (2A): Quality presets (low, medium, high, ultra).
- **`src/game/engine.ts`** (2A): WebGPU renderer with WebGL 2 fallback, scene, lights, sky, orbit camera, loop.
- **`src/components/PocketlingsGame.tsx`** (2A): Client shell, HUD, loading and error overlays.
- **`src/app/page.tsx`** (2A): Renders the game shell.
- **`tsconfig.json`** (2A): Next build adds generated type includes.
- **`STATE.md`** (2A): Task, recovery point and checks.

#### COMPLETED STEPS

- **1A** (`5948580633b574d2b28f8125d1ae61c8fdbf2061`): Scaffold, three.js dependency and planning state. Evidence: remote ref equals local HEAD; `next typegen` ok; `tsc --noEmit` exit 0; `npm run build` ok.

### CHECKS

| UTC | Step | Commit | Command or procedure | Result | Evidence |
|---|---|---|---|---|---|
| 2026-12-28T19:01:12Z | 1A | `5948580633b574d2b28f8125d1ae61c8fdbf2061` | Remote SHA check, `npx next typegen`, `tsc --noEmit`, `npm run build` | PASS | Remote SHA equals local HEAD; tsc exit 0; build ok. |
| 2026-12-28T19:01:12Z | 2A | `THIS` | `tsc --noEmit` before commit; remote SHA check; `npx next typegen`; `tsc --noEmit`; `npm run build` on the pushed SHA | PENDING | Run after remote SHA verification. |

## PROBLEMS/LIMITS

- The push token is passed per command and never written to `.git/config` or to this file.
- WebGPU cannot be verified in the headless sandbox. The WebGL fallback path is the verified one.
- Terrain grain texture is procedural pixel noise, not a photographic HDRI or PBR texture set yet (see TODO).

## COMMITS

- **`THIS`:** 2A: WebGPU/WebGL renderer, biome terrain, water, props, villages and lighthouse
- **`17a37b0ead0a98a691d1f6b5c185f9a3582be182`:** 1A receipt: state-only record of the verified checks for `5948580633b574d2b28f8125d1ae61c8fdbf2061`
- **`5948580633b574d2b28f8125d1ae61c8fdbf2061`:** 1A: import scaffold, three.js dependency and planning state
- **`25259570d56b018b007057fef2f1cb4a278e106c`:** Base `arena_dev` (starting point, not a task commit)
