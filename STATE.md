# STATE.md

## GIT

**Repo:** `https://github.com/MRGG-05/pocketlings.git`

**Base Branch:** `arena_dev` at `25259570d56b018b007057fef2f1cb4a278e106c`

**Session Branch:** `arena_dev_claude-A8`

**Last Successful Commit:** `f783302554fdfc24b88c575db2deadc94967e9dd`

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
2. [x] *Part 2: 3D world*
   - [x] *2A: Renderer, biomes, terrain and landmarks*
   - [x] *2B: Weather, seasons, day/night and graphics settings*
3. [x] *Part 3: Gameplay*
   - [x] *3A: Player, encounters, creature data, battle, catching and party*
4. [ ] *Part 4: Persistence and UI*
   - [ ] *4A: Drizzle schema, save API and menus*
5. [ ] *Part 5: Documentation and release*
   - [ ] *5A: Docs, final validation and handoff*

## DETAILS

### CURRENT PART/STEP

**Step:** 4A

**Status:** `PENDING_CHECKS`

Added the Drizzle `players` table, a validated save API (GET, PUT, DELETE), client save helpers with a browser profile id, loading on start, autosave every 30 seconds, manual save, save after battles, and a new-game action. Remaining proof: commit pushed, remote SHA equals HEAD, typegen, tsc and build pass, and `drizzle-kit push` applies the schema.

### NEXT STEP

Push 4A, verify the remote SHA, apply the schema with `npx drizzle-kit push`, run the checks, then write the documentation step.

### LAST CHANGES

#### FILES

- **`src/db/schema.ts`** (4A): `players` table with JSON party, box and inventory.
- **`src/game/saveValidation.ts`** (4A): Server-side validation of save payloads.
- **`src/app/api/save/route.ts`** (4A): GET, PUT and DELETE handlers for saves.
- **`src/game/save.ts`** (4A): Client profile id and save helpers.
- **`src/components/PocketlingsGame.tsx`** (4A): Load on start, autosave, manual save, new game.
- **`STATE.md`** (4A): Task, recovery point and checks.

#### COMPLETED STEPS

- **1A** (`5948580633b574d2b28f8125d1ae61c8fdbf2061`): Scaffold, three.js dependency and planning state.
- **2A** (`871d5794645fd8c2bd9133ab937dffcaf46019da`): WebGPU/WebGL renderer, biome terrain, water, props, villages and lighthouse.
- **2B** (`30cf2f27dd5f95c1c00d54f8b954bbb2c84c30f3`): Weather, seasons, day/night cycle, environment control panel and graphics settings.
- **3A** (`f783302554fdfc24b88c575db2deadc94967e9dd`): Trainer, tall-grass encounters, original species, battle, catching and team.

### CHECKS

| UTC | Step | Commit | Command or procedure | Result | Evidence |
|---|---|---|---|---|---|
| 2026-12-28T19:11:34Z | 1A | `5948580633b574d2b28f8125d1ae61c8fdbf2061` | Remote SHA check, `npx next typegen`, `tsc --noEmit`, `npm run build` | PASS | Remote SHA equals local HEAD; tsc exit 0; build ok. |
| 2026-12-28T19:11:34Z | 2A | `871d5794645fd8c2bd9133ab937dffcaf46019da` | Remote SHA check, `npx next typegen`, `tsc --noEmit`, `npm run build` | PASS | Remote SHA equals local HEAD; tsc exit 0; build ok. Browser render not checked. |
| 2026-12-28T19:11:34Z | 2B | `30cf2f27dd5f95c1c00d54f8b954bbb2c84c30f3` | Remote SHA check, `npx next typegen`, `tsc --noEmit`, `npm run build` | PASS | Remote SHA equals local HEAD; tsc exit 0; build ok. Browser render not checked. |
| 2026-12-28T19:11:34Z | 3A | `f783302554fdfc24b88c575db2deadc94967e9dd` | Remote SHA check, `npx next typegen`, `tsc --noEmit`, `npm run build` | PASS | Remote SHA equals local HEAD; tsc exit 0; build ok. Browser play not checked. |
| 2026-12-28T19:11:34Z | 4A | `THIS` | `tsc --noEmit` before commit; remote SHA check; `drizzle-kit push`; `npx next typegen`; `tsc --noEmit`; `npm run build` on the pushed SHA | PENDING | Run after remote SHA verification. |

## PROBLEMS/LIMITS

- The push token is passed per command and never written to `.git/config` or to this file.
- WebGPU cannot be verified in the headless sandbox. The WebGL fallback path is the verified one, and only by build and typecheck so far.
- Terrain grain texture is procedural pixel noise, not a photographic HDRI or PBR texture set yet (see TODO).
- Wetness is global (terrain roughness and darkening). Per-puddle reflections and god rays are not implemented yet (see TODO).
- Battle rules are not unit-tested yet; they are checked by typecheck and build only.
- Saves are keyed by a browser profile id in localStorage. There is no account system yet.

## COMMITS

- **`THIS`:** 4A: Drizzle players table, save API, autosave, new game and profile id
- **`f0ca03a6f3fe3864bec8a452c7de4d02cc5b97b2`:** 3A receipt: state-only record of the verified checks for `f783302554fdfc24b88c575db2deadc94967e9dd`
- **`f783302554fdfc24b88c575db2deadc94967e9dd`:** 3A: trainer, tall-grass encounters, original species, battle, catching and team
- **`dda42dd839fb7bbf037d4a27680f49b4ab419662`:** 2B receipt: state-only record of the verified checks for `30cf2f27dd5f95c1c00d54f8b954bbb2c84c30f3`
- **`30cf2f27dd5f95c1c00d54f8b954bbb2c84c30f3`:** 2B: weather, seasons, day/night cycle, environment control panel and graphics settings
- **`97b4c2330735c923a9a79a15707824903f84d98e`:** 2A receipt: state-only record of the verified checks for `871d5794645fd8c2bd9133ab937dffcaf46019da`
- **`871d5794645fd8c2bd9133ab937dffcaf46019da`:** 2A: WebGPU/WebGL renderer, biome terrain, water, props, villages and lighthouse
- **`17a37b0ead0a98a691d1f6b5c185f9a3582be182`:** 1A receipt: state-only record of the verified checks for `5948580633b574d2b28f8125d1ae61c8fdbf2061`
- **`5948580633b574d2b28f8125d1ae61c8fdbf2061`:** 1A: import scaffold, three.js dependency and planning state
- **`25259570d56b018b007057fef2f1cb4a278e106c`:** Base `arena_dev` (starting point, not a task commit)
