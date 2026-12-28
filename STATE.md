# STATE.md
Part of the Skill: arena-wa-state

## GIT

**Repo:** `https://github.com/MRGG-05/pocketlings.git`

**Base Branch:** `arena_dev` at `25259570d56b018b007057fef2f1cb4a278e106c`

**Session Branch:** `arena_dev_claude-A9`

**Last Successful Commit:** `776ec3b534ca24f2acb298c23ccd091dbec376a3`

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
   - [x] *1B: Engine: WebGPU renderer with WebGL fallback, post-processing, settings*
2. [ ] *Part 2: World*
   - [x] *2A: Procedural PBR textures, terrain, biomes, water*
   - [x] *2B: Sky, day/night, seasons, weather, wetness and puddles*
   - [ ] *2C: Props: flora, villages, city, lighthouse*
3. [ ] *Part 3: Gameplay*
   - [ ] *3A: Player, camera, creatures, wild roaming*
   - [ ] *3B: Battle, catching, party, HUD and menus*
4. [ ] *Part 4: Docs and release*
   - [ ] *4A: Documentation, final build, PR*

## DETAILS

### CURRENT PART/STEP

**Step:** 3B

**Status:** `PENDING_CHECKS`

Props (flora, villages, city, lighthouse, lava), gameplay (player, camera, NPCs, wild spawns, battle, catching, trainers, shop, save), React UI and docs implemented. Clean-worktree build, smoke test and scripted end-to-end gameplay test pending for steps 2C, 3A, 3B.

### NEXT STEP

Run clean-worktree build, smoke test and e2e test on the pushed SHA.

### LAST CHANGES

#### FILES

- **`src/game/world/props.ts`** (2C): Instanced flora, rocks, grass, buildings, city, lighthouse, lava.
- **`src/game/game.ts, creatures3d.ts, store.ts`** (3A): Player, camera, NPCs, wild creatures, toon models.
- **`src/game/data.ts, battle.ts, src/ui/Screens.tsx, src/App.tsx`** (3B): Species, moves, battle logic, UI.
- **`README.md, CLAUDE.md, DESIGN.md, TODO.md, HANDOFF.md, tools/`** (3B): Documentation and headless test tools.
- **`STATE.md`** (3B): Track the task, recovery point and checks.

#### COMPLETED STEPS

- **2B**: Clean worktree build OK; headless Chromium WebGL2 low preset rendered terrain/water/sky with no console errors; high preset effect stack (gtao, ssr, volumetric-fog, godrays, bloom, grading, vignette, grain, fxaa) built without errors (776ec3b534)
- **2A**: Clean worktree build OK; headless Chromium WebGL2 low preset rendered terrain/water/sky with no console errors; high preset effect stack (gtao, ssr, volumetric-fog, godrays, bloom, grading, vignette, grain, fxaa) built without errors (776ec3b534)
- **1B**: Clean worktree build OK; headless Chromium WebGL2 low preset rendered terrain/water/sky with no console errors; high preset effect stack (gtao, ssr, volumetric-fog, godrays, bloom, grading, vignette, grain, fxaa) built without errors (776ec3b534)

### CHECKS

| UTC | Step | Commit | Command or procedure | Result | Evidence |
|---|---|---|---|---|---|
| 2026-12-28 20:10Z | 3B | `THIS` | clean worktree npm run build; tools/smoke.sh low preset WebGL2; tools/e2e.js scripted gameplay test | PENDING | Run after remote SHA verification. |
| 2026-12-28 19:41Z | 2A | `776ec3b534ca24f2acb298c23ccd091dbec376a3` | Same tested revision as above | PASS | Clean worktree build OK; headless Chromium WebGL2 low preset rendered terrain/water/sky with no console errors; high preset effect stack (gtao, ssr, volumetric-fog, godrays, bloom, grading, vignette, grain, fxaa) built without errors |
| 2026-12-28 19:41Z | 1B | `776ec3b534ca24f2acb298c23ccd091dbec376a3` | Same tested revision as above | PASS | Clean worktree build OK; headless Chromium WebGL2 low preset rendered terrain/water/sky with no console errors; high preset effect stack (gtao, ssr, volumetric-fog, godrays, bloom, grading, vignette, grain, fxaa) built without errors |
| 2026-12-28 19:38Z | 2B | `776ec3b534ca24f2acb298c23ccd091dbec376a3` | npm run build in clean worktree; headless Chromium smoke test (preset=low, WebGL2): no console errors, canvas rendered | PASS | Clean worktree build OK; headless Chromium WebGL2 low preset rendered terrain/water/sky with no console errors; high preset effect stack (gtao, ssr, volumetric-fog, godrays, bloom, grading, vignette, grain, fxaa) built without errors |

## PROBLEMS/LIMITS

- Task heading says "Podracer Rennspiel" but the Auftrag asks for a Pokemon-style game (Pocketlings); Auftrag followed.
- WebGPU cannot be exercised in the headless sandbox (no GPU); only the WebGL2 fallback path can be smoke-tested here.

## COMMITS

- **`THIS`:** 2C+3A+3B: props, gameplay, battle system, UI, docs and test tools
- **`b185204f501557d339cb327d0be28f0157395485`:** 2B: verification receipt for 1B+2A+2B
- **`776ec3b534ca24f2acb298c23ccd091dbec376a3`:** 1B+2A+2B: engine, post stack, terrain, water, sky, seasons, weather
- **`af4ae9185376788ccdf86b1de02a8227179b623a`:** 1A: planning checkpoint, scaffold and STATE.md
