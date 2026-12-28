# STATE.md
Part of the Skill: arena-wa-state

## GIT

**Repo:** `https://github.com/MRGG-05/pocketlings.git`

**Base Branch:** `arena_dev` at `25259570d56b018b007057fef2f1cb4a278e106c`

**Session Branch:** `arena_dev_claude-7f3k`

**Last Successful Commit:** `none`

**Remote:** `origin`

**Pull Request:** Not opened. Target the base branch. Stop for review unless merging is authorized.

## TASK DESCRIPTION

**Session Number:** 1

**Goal:** Pocketlings: 3D-Monstersammelspiel im Pokemon-Anime-Stil (WebGPU mit WebGL2-Fallback).

**Scope and exclusions:** Offene Inselwelt mit Wiesen, Canyon, Bergen, Wald, Fluss/See/Meer, Wueste, Vulkan, Doerfern, Stadt, Leuchtturm; Wetter und Jahreszeiten; erweiterte Grafikeinstellungen. Die Ueberschrift "Podracer Rennspiel" im Auftrag widerspricht dem Detailtext; umgesetzt wird der Detailtext.

**Acceptance criteria:** Build erzeugt lauffaehige dist/index.html; neues Spiel, Erkunden, Kampf, Fangen, Speichern funktionieren im Browser.

**Required checks:** `npx tsc --noEmit`, `npm run build`, Headless-Browser-Smoketest `node scripts/smoke.mjs`.

## TODO PROGRESS LIST

1. [ ] *Part 1: Projektbasis*
   - [ ] *1A: Plan, Abhaengigkeiten (three) und Session-Branch*
2. [ ] *Part 2: 3D-Welt und Grafik*
   - [ ] *2A: Terrain, Wasser, Vegetation, Bauten, Himmel, Wetter, Post-Processing (WebGPU/WebGL2)*
3. [ ] *Part 3: Spielinhalt*
   - [ ] *3A: Pocketlings, Kaempfe, Fangen, NPCs, Arenen, UI, Einstellungen, Speichern, Audio*
4. [ ] *Part 4: Qualitaetssicherung*
   - [ ] *4A: Browser-Tests (WebGPU + WebGL2), Screenshots, Fehlerbehebung*
5. [ ] *Part 5: Dokumentation*
   - [ ] *5A: HANDOFF, README, CLAUDE, DESIGN, TODO*

## DETAILS

### CURRENT PART/STEP

**Step:** 1A

**Status:** `PENDING_CHECKS`

Projektbasis aus Vorlage, three.js installiert. Zu pruefen: Template-Build.

### NEXT STEP

Terrain- und Renderpipeline (2A) implementieren.

### LAST CHANGES

#### FILES

- **`STATE.md`** (1A): Track the task, recovery point and checks.

#### COMPLETED STEPS

- None verified yet.

### CHECKS

| UTC | Step | Commit | Command or procedure | Result | Evidence |
|---|---|---|---|---|---|
| 2026-12-28T04:18Z | 1A | `THIS` | npm run build + Schritt-Pruefung | PENDING | Run after remote SHA verification. |

## PROBLEMS/LIMITS

- Noch keine.

## COMMITS

- **`THIS`:** 1A: Plan, three 0.188 und STATE.md
