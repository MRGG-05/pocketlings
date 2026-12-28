# STATE.md

## GIT

**Repo:** `https://github.com/MRGG-05/pocketlings.git`

**Base Branch:** `arena_dev` at `25259570d56b018b007057fef2f1cb4a278e106c`

**Session Branch:** `arena_dev_claude-A8`

**Last Successful Commit:** `none`

**Remote:** `origin`

**Pull Request:** Not opened. Target the base branch `arena_dev`. Stop for review unless merging is authorized.

## TASK DESCRIPTION

**Session Number:** 1

**Goal:** Build "Pocketlings", a 3D Pokemon-style creature-collecting game in the browser: Next.js App Router, Three.js renderer with WebGPU and automatic WebGL fallback, PostgreSQL persistence via Drizzle ORM.

**Scope and exclusions:** In scope: 3D overworld (meadows, canyons, mountains, forests, rivers/lakes/sea, deserts, volcano, villages, lighthouse), dynamic weather and seasons, day/night cycle, graphics settings, creature encounters, turn-based battles, catching, party, DB save/load, documentation set (README, CLAUDE, DESIGN, TODO, HANDOFF). Out of scope: multiplayer, licensed Pokemon assets, real ray tracing (listed in TODO).

**Acceptance criteria:** `/` shows a playable 3D world. WASD moves the trainer. All biomes and landmarks are visible. Encounters open a battle, catching works, progress saves to Postgres and reloads. Docs are updated.

**Required checks:** `npx next typegen`, `npm exec tsc -- --noEmit`, `npm run build`, `build_and_start` (healthcheck `/api/health`).

## TODO PROGRESS LIST

1. [ ] *Part 1: Repository and planning*
   - [ ] *1A: Import scaffold, three.js dependency and planning state*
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

**Step:** 1A

**Status:** `PENDING_CHECKS`

Imported the Next.js PostgreSQL scaffold into the repository root, added three.js and its typings, and wrote this plan. Remaining proof: the commit is pushed, the remote SHA equals local HEAD, and typecheck and build pass on that SHA.

### NEXT STEP

Push 1A, verify the remote SHA, then run `tsc` and `npm run build` on it. Record PASS in a state-only receipt before starting 2A.

### LAST CHANGES

#### FILES

- **`STATE.md`** (1A): Task, recovery point and checks.
- **`package.json`, `package-lock.json`** (1A): Added `three` and `@types/three`.
- **`src/`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `postcss.config.mjs`, `drizzle.config.json`** (1A): Next.js PostgreSQL scaffold from the base branch.
- **`.gitignore`** (1A): Ignore generated `next-env.d.ts`.

#### COMPLETED STEPS

- None verified yet.

### CHECKS

| UTC | Step | Commit | Command or procedure | Result | Evidence |
|---|---|---|---|---|---|
| 2026-12-28T18:55:05Z | 1A | `THIS` | Remote SHA check, `npx next typegen`, `tsc --noEmit`, `npm run build` on the pushed SHA | PENDING | Run after remote SHA verification. |

## PROBLEMS/LIMITS

- The push token is passed per command and never written to `.git/config` or to this file.
- WebGPU cannot be verified in the headless sandbox. The WebGL fallback path is the verified one.

## COMMITS

- **`THIS`:** 1A: Import scaffold, three.js dependency and planning state
- **`25259570d56b018b007057fef2f1cb4a278e106c`:** Base `arena_dev` (starting point, not a task commit)
