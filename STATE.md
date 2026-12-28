# STATE.md
Part of the Skill: arena-wa-state

## GIT

**Repo:** `https://github.com/MRGG-05/pocketlings.git`

**Base Branch:** `arena_dev` at `25259570d56b018b007057fef2f1cb4a278e106c`

**Session Branch:** `arena_dev_claude-7f3k`

**Last Successful Commit:** `2ddf280a7ba7df9de9ca57d360a44bd5a90e3381`

**Remote:** `origin`

**Pull Request:** Not opened. Target the base branch. Stop for review unless merging is authorized.

## TASK DESCRIPTION

**Session Number:** 1

**Goal:** Pocketlings: 3D-Monstersammelspiel im Pokemon-Anime-Stil (WebGPU mit WebGL2-Fallback).

**Scope and exclusions:** Offene Inselwelt mit Wiesen, Canyon, Bergen, Wald, Fluss/See/Meer, Wueste, Vulkan, Doerfern, Stadt, Leuchtturm; Wetter und Jahreszeiten; erweiterte Grafikeinstellungen. Die Ueberschrift "Podracer Rennspiel" im Auftrag widerspricht dem Detailtext; umgesetzt wird der Detailtext.

**Acceptance criteria:** Build erzeugt lauffaehige dist/index.html; neues Spiel, Erkunden, Kampf, Fangen, Speichern funktionieren im Browser.

**Required checks:** `npx tsc --noEmit`, `npm run build`, Headless-Browser-Smoketest `node scripts/smoke.mjs`.

## TODO PROGRESS LIST

1. [x] *Part 1: Projektbasis*
   - [x] *1A: Plan, Abhaengigkeiten (three) und Session-Branch*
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

**Step:** 2A

**Status:** `PENDING_CHECKS`

Welt und Pipeline implementiert. Zu pruefen: tsc, Build, Browserstart.

### NEXT STEP

Smoketest ausfuehren.

### LAST CHANGES

#### FILES

- **`src/game/world/*`** (2A): Karte, Terrain, Wasser, Himmel, Wetter, Vegetation, Bauten
- **`src/game/render/*`** (2A): Post-Processing und Uniforms
- **`src/game/*.ts`** (3A): Engine, Kampf, Regeln, Modelle, Audio
- **`src/ui/*, src/App.tsx`** (3A): Oberflaeche
- **`scripts/smoke.mjs`** (4A): Headless-Smoketest
- **`STATE.md`** (2A): Track the task, recovery point and checks.

#### COMPLETED STEPS

- 1A: verifiziert (siehe CHECKS).

### CHECKS

| UTC | Step | Commit | Command or procedure | Result | Evidence |
|---|---|---|---|---|---|
| 2026-12-28T04:33Z | 2A | `THIS` | npm run build + Schritt-Pruefung | PENDING | Run after remote SHA verification. |
| 2026-12-28T04:18Z | 1A | `2ddf280a7ba7df9de9ca57d360a44bd5a90e3381` | npm run build + Schritt-Pruefung | PASS | npm run build erfolgreich |

## PROBLEMS/LIMITS

- Hardware-Tessellation gibt es im Browser nicht; stattdessen LOD-Chunks mit hoher Netzdichte.
- Kein hardwarebeschleunigtes Raytracing; GI ueber Himmels-Umgebungslicht und GTAO.

## COMMITS

- **`THIS`:** 2A: 3D-Welt und Grafikpipeline
- **`9dd9873147223e70d7a8014e008b426885546a4f`:** 1A: Verifikationsbeleg
- **`2ddf280a7ba7df9de9ca57d360a44bd5a90e3381`:** 1A: Plan, three 0.188 und STATE.md
