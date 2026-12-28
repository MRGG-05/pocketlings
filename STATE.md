# STATE.md
Part of the Skill: arena-wa-state

## GIT

**Repo:** `https://github.com/MRGG-05/pocketlings.git`

**Base Branch:** `arena_dev` at `25259570d56b018b007057fef2f1cb4a278e106c`

**Session Branch:** `arena_dev_claude-A9`

**Last Successful Commit:** `none`

**Remote:** `origin`

**Pull Request:** Not opened. Target `arena_dev`. Stop for review unless merging is authorized.

## TASK DESCRIPTION

**Session Number:** 1

**Goal:** Build "Pocketlings", a Pokemon-style 3D anime-look creature-collecting game (React+Vite+Tailwind, three.js WebGPU renderer with WebGL2 fallback, HQ PBR/post-process stack, biomes, weather, seasons, battles, docs).

**Scope and exclusions:** Browser game only, procedural assets (no external art). Excluded: multiplayer, audio assets, mobile-native packaging. Task heading says "Podracer Rennspiel" but the Auftrag text defines Pocketlings; Auftrag followed.

**Acceptance criteria:** `npm run build` succeeds; headless browser loads the built page without console errors, renders the 3D world (screenshot not black) in WebGL2 fallback; battle can be started and finished; docs HANDOFF/README/CLAUDE/DESIGN/TODO/STATE present.

**Required checks:** `npm run build` on a clean worktree of the pushed SHA; Playwright headless smoke test (page loads, canvas renders, no uncaught errors) on the built dist.

## TODO PROGRESS LIST

1. [ ] *Part 1: Foundation*
   - [ ] *1A: Repo clone, session branch, deps, planning STATE*
   - [ ] *1B: Engine: WebGPU renderer with WebGL fallback, post-processing, settings*
2. [ ] *Part 2: World*
   - [ ] *2A: Procedural PBR textures, terrain, biomes, water*
   - [ ] *2B: Sky, day/night, seasons, weather, wetness and puddles*
   - [ ] *2C: Props: flora, villages, city, lighthouse*
3. [ ] *Part 3: Gameplay*
   - [ ] *3A: Player, camera, creatures, wild roaming*
   - [ ] *3B: Battle, catching, party, HUD and menus*
4. [ ] *Part 4: Docs and release*
   - [ ] *4A: Documentation, final build, PR*

## DETAILS

### CURRENT PART/STEP

**Step:** 1A

**Status:** `IN_PROGRESS`

Planning checkpoint: repo initialised in the project root, session branch created from `arena_dev`, three.js r188 installed, headless Chromium (WebGL2/SwiftShader) available for smoke tests. Nothing implemented yet.

### NEXT STEP

Implement 1B: `src/game/engine` renderer (WebGPURenderer, auto WebGL2 fallback) with TSL post-processing and a settings store.

### LAST CHANGES

#### FILES

- **`STATE.md`** (1A): Track the task, recovery point and checks.
- **`package.json, package-lock.json, vite.config.ts, tsconfig.json, index.html, src/`** (1A): Project scaffold added to the clone (base repo only had skills/ and README).

#### COMPLETED STEPS

- None verified yet.

### CHECKS

| UTC | Step | Commit | Command or procedure | Result | Evidence |
|---|---|---|---|---|---|

## PROBLEMS/LIMITS

- Task heading says "Podracer Rennspiel" but the Auftrag asks for a Pokemon-style game (Pocketlings); Auftrag followed.
- WebGPU cannot be exercised in the headless sandbox (no GPU); only the WebGL2 fallback path can be smoke-tested here.

## COMMITS

- **`THIS`:** 1A: planning checkpoint, scaffold and STATE.md
