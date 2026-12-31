# STATE.md
Part of the Skill: arena-wa-state

## GIT

**Repo:** `https://github.com/MRGG-05/pocketlings.git`

**Base Branch:** `arena_dev` at `d8a166cdf383055aa9328dda12a2d04eb2dd7ceb`

**Session Branch:** `arena_dev_Claude9E_2` (angefordert war `arena_dev_Claude9E`; siehe PROBLEMS/LIMITS)

**Last Successful Commit:** `none`

**Remote:** `origin`

**Pull Request:** Nicht geöffnet (nicht angefordert). Zielbranch wäre `arena_dev`.

## TASK DESCRIPTION

**Session Number:** 2

**Goal:** „Pocketlings“ als 3D-Spiel im Pokémon-Anime-Stil ausbauen: kräftige Farben, klare Linien, Landschaften (Wiesen, Canyons, Gebirge, Wälder, Flüsse/Seen/Meer, Wüste, Vulkan), Dörfer/Städte/Leuchtturm, dynamisches Wetter und Jahreszeiten, gemütlich, mildes asiatisches Klima; Next-Gen-Grafik über WebGPU (WebGL-Fallback) mit erweiterten Grafikeinstellungen.

**Scope and exclusions:** Nur eigener Branch `arena_dev_Claude9E_2`; `arena_dev_Claude9E` gehört einem parallel laufenden Agenten. Andere `arena_dev_*`-Branches nicht anfassen. Keine Geheimnisse ins Repo.

**Acceptance criteria:** `npm run build` erzeugt lauffähige `dist/index.html`; Spiel startet unter WebGPU bzw. WebGL2 ohne Konsolenfehler; Screenshots belegen die Grafik; Doku (HANDOFF, README, CLAUDE, DESIGN, TODO) aktuell.

**Required checks:** `npm run typecheck`, `npm run build`, Headless-Screenshots (WebGL2).

## TODO PROGRESS LIST

1. [x] *Part 1: Grundlage*
   - [x] *1A: Vite-Standalone-Build + Baseline-Screenshots (Regionen-Tour)*
2. [x] *Part 2: Spiel & Bugs (HANDOFF-Audit)*
   - [x] *2A: Speichern lokal pro Platz, Server optional (Funde 1–5, 7, 11)*
   - [x] *2B: Funde 8 (Lint), 9, 10, 12, 13, 14, 16, 18*
3. [ ] *Part 3: Grafik*
   - [ ] *3A: Dünen, kein Fels auf Sand, Canyon-Klüfte, Grasgröße, atmosphärische Streuung (umgesetzt, Sichtprüfung offen)*
   - [ ] *3B: Erweiterte Grafikoptionen, Titelbild (Fund 19)*
4. [ ] *Part 4: Doku und Abschluss*
   - [ ] *4A: HANDOFF, README, CLAUDE, DESIGN, TODO; Endprüfung*

## DETAILS

### CURRENT PART/STEP

**Step:** 3A

**Status:** `PENDING_CHECKS`

2A/2B geprüft (Speichertest 5/5, lint/typecheck/build grün). 3A umgesetzt.

### NEXT STEP

Regionen-Tour neu rendern und Wüste/Canyon/Gras/Himmel vergleichen.

### LAST CHANGES

#### FILES

- **`src/game/core/saves.ts`, `platform.ts`, `lib/save-validation.ts`** (2A): lokal pro Platz, geprüft, Server optional.
- **`engine.ts`, `screens.tsx`, `battle.ts`, `touch.tsx`, `common.tsx`, `dialog.tsx`, `battle.tsx`, `menu.tsx`** (2A/2B): Audit-Fixes.
- **`layout.ts`, `terrain.ts`, `textures.ts`, `vegetation.ts`, `sky.ts`** (3A): Grafik.

#### COMPLETED STEPS

- 1A: Build + 8 Regionen-Screenshots, keine Konsolenfehler außer 404 (fehlende API).
- 2A: Speichertest (speichern, neu laden, weiterspielen, löschen, kaputte Daten) 5/5.
- 2B: `npm run lint` 0 Probleme.

### CHECKS

| UTC | Step | Commit | Command or procedure | Result | Evidence |
|---|---|---|---|---|---|
| 2026-12-31 | 2A | `THIS` | Headless-Speichertest | PASS | 5/5, 0 API-Anfragen, 0 Fehler. |
| 2026-12-31 | 2B | `THIS` | `npm run lint && npm run typecheck && npm run build` | PASS | 0 Probleme. |
| 2026-12-31 | 1A | `8e1b66a` | Build + Screenshots | PASS | 8 Regionen gerendert. |

## PROBLEMS/LIMITS

- `arena_dev_Claude9E` gehört einem parallel laufenden Agenten; nicht überschreiben.
- Headless-Browser kann WebGPU nicht anzeigen; Tests laufen mit WebGL2.
- GitHub-Token wurde im Chat geteilt; nicht im Repo. Nach der Session erneuern.

## COMMITS

- **`THIS`:** 2A/2B/3A: Speichern repariert, Audit-Fixes, Grafik-Korrekturen.
- **`THIS`:** 1A: Vite-Standalone-Build, STATE Session 2.
