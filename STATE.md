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

**Step:** 2B

**Status:** `PENDING_CHECKS`

Engine (WebGPU->WebGL2 fallback, TSL post stack: GTAO, SSR, volumetric fog, godrays, bloom, DOF, grading, filmic tone mapping, vignette, grain, FXAA), settings store, procedural PBR textures, LOD terrain with parallax/wet/puddles/snow, water, sky/seasons/weather. Steps 1B, 2A, 2B implemented; clean-checkout build and headless smoke test pending.

### NEXT STEP

Run clean-worktree build and low-preset smoke test on the pushed SHA.

### LAST CHANGES

#### FILES

- **`src/game/engine/engine.ts`** (1B): Renderer bootstrap and post pipeline.
- **`src/game/settings.ts`** (1B): Graphics settings store and presets.
- **`src/game/world/map.ts, noise.ts, textures.ts, terrain.ts, water.ts`** (2A): Heightmap, biomes, rivers, lake, PBR textures, LOD terrain, water.
- **`src/game/world/environment.ts`** (2B): Sky, time, seasons, weather, fog, IBL, particles.
- **`src/game/game.ts, src/App.tsx, index.html`** (1B): World-only game skeleton and loader UI.
- **`STATE.md`** (2B): Track the task, recovery point and checks.

#### COMPLETED STEPS

- None verified yet.

### CHECKS

| UTC | Step | Commit | Command or procedure | Result | Evidence |
|---|---|---|---|---|---|
| 2026-12-28 19:38Z | 2B | `THIS` | npm run build in clean worktree; headless Chromium smoke test (preset=low, WebGL2): no console errors, canvas rendered | PENDING | Run after remote SHA verification. |

## PROBLEMS/LIMITS

- Task heading says "Podracer Rennspiel" but the Auftrag asks for a Pokemon-style game (Pocketlings); Auftrag followed.
- WebGPU cannot be exercised in the headless sandbox (no GPU); only the WebGL2 fallback path can be smoke-tested here.

## COMMITS

- **`THIS`:** 1B+2A+2B: engine, post stack, terrain, water, sky, seasons, weather
- **`af4ae9185376788ccdf86b1de02a8227179b623a`:** 1A: planning checkpoint, scaffold and STATE.md
