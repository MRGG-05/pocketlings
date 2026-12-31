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

1. [ ] *Part 1: Grundlage*
   - [ ] *1A: Vite-Standalone-Build + Baseline-Screenshots*
2. [ ] *Part 2: Grafik und Anime-Look*
   - [ ] *2A: Lücken der Grafik-Anforderungen schließen (nach Baseline)*
3. [ ] *Part 3: Spiel & Bugs*
   - [ ] *3A: Audit-Muss-Fehler 1–4 (Speichern) und weitere Funde*
4. [ ] *Part 4: Doku und Abschluss*
   - [ ] *4A: HANDOFF, README, CLAUDE, DESIGN, TODO; Endprüfung*

## DETAILS

### CURRENT PART/STEP

**Step:** 1A

**Status:** `PENDING_CHECKS`

Vite-Build ergänzt (Next.js bleibt). Screenshots stehen noch aus.

### NEXT STEP

Baseline-Screenshots mit Headless-Chromium erstellen und Grafik bewerten.

### LAST CHANGES

#### FILES

- **`vite.config.ts`, `index.html`, `src/main.tsx`, `src/App.tsx`** (1A): Standalone-Build nach `dist/index.html`.
- **`package.json`** (1A): `build` = Vite, `build:next` = Next.js; Vite-DevDependencies.
- **`STATE.md`** (1A): Session 2.

#### COMPLETED STEPS

- None verified yet.

### CHECKS

| UTC | Step | Commit | Command or procedure | Result | Evidence |
|---|---|---|---|---|---|
| (lokal) | 1A | `THIS` | `npm run build`, `npm run typecheck` | PASS | dist/index.html 1,5 MB; keine TS-Fehler. |

## PROBLEMS/LIMITS

- `arena_dev_Claude9E` wurde während dieser Session von einem anderen Agenten angelegt und aktiv beschrieben (Commits `d8bd8b6`, `134d689`, 06:47–06:48 UTC). Nicht überschrieben, nicht vermischt; diese Arbeit läuft auf `_2`.
- Session 1 (Audit) liegt auf `arena_dev` (Commit `d8a166c`); Funde in `HANDOFF.md` Abschnitt 5.
- GitHub-Token wurde im Chat geteilt; nicht im Repo. Nach der Session erneuern.

## COMMITS

- **`THIS`:** 1A: Vite-Standalone-Build, STATE Session 2.
