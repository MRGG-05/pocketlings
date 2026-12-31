# STATE.md
Part of the Skill: arena-wa-state

## GIT

**Repo:** `https://github.com/MRGG-05/pocketlings.git`

**Base Branch:** `arena_dev` at `25259570d56b018b007057fef2f1cb4a278e106c`

**Session Branch:** `arena_dev_Claude9E` (vom Nutzer vorgegeben; kein Branch vorher vorhanden, daher neuer Start)

**Last Successful Commit:** `134d689198684dd8388d5ad5667418af315d792f` (1A, verifiziert)

**Remote:** `origin` (Credential-frei gespeichert; Token nur beim Push per URL)

**Pull Request:** Keiner geöffnet. Kein Merge erlaubt.

## TASK DESCRIPTION

**Session Number:** 1

**Goal:** Pocketlings-Spiel (Next.js + three.js, Pokémon-Stil) weiterentwickeln: zuerst den Basisstand reparieren (Build muss grün sein, Speichern darf nicht hart crashen), danach die offene Liste aus `HANDOFF.md` abarbeiten und die Doku nach Auftrag pflegen.

**Scope and exclusions:** Keine Änderungen am Base-Branch. Kein Merge ohne Freigabe. Keine Token in Dateien.

**Acceptance criteria:**
- `npm run typecheck` grün
- `npm run lint` grün (0 Fehler)
- `npm run build` grün
- Ohne `DATABASE_URL` startet das Spiel und meldet „nur lokal“ statt 500
- Gelöschter Spielstand kommt nicht zurück; Sicherungen pro Platz

**Required checks:** `npm run typecheck`, `npm run lint`, `npm run build`, Start-Check des Dev-Servers (`curl /api/health`).

## TODO PROGRESS LIST

1. [ ] *Part 0: Basis*
   - [ ] *0A: Repo ins Root, Baseline-Checks (typecheck grün, lint rot, build rot)*
2. [ ] *Part 1: Build und Speichern (HANDOFF Fund 1–4)*
   - [ ] *1A: Datenbank optional machen; Build grün; API-Antwort 503 mit klarer Meldung*
   - [ ] *1B: Löschen entfernt auch die lokale Sicherung; „Weiterspielen“ aktualisiert sich*
   - [ ] *1C: Sicherung pro Spielplatz; „Weiterspielen“ wählt den neuesten Stand*
   - [ ] *1D: Sicherung beim Laden prüfen (parseSaveData)*
3. [ ] *Part 2: Lint (HANDOFF Fund 8)*
   - [ ] *2A: 5 Fehler `react-hooks/set-state-in-effect` beheben*
   - [ ] *2B: 12 ungenutzte eslint-disable-Kommentare entfernen*
4. [ ] *Part 3: Dokumentation*
   - [ ] *3A: HANDOFF.md, README.md, CLAUDE.md, DESIGN.md, TODO.md aktualisieren*
   - [ ] *3B: Abschluss-Checks und Remote-SHA-Prüfung*

## DETAILS

### CURRENT PART/STEP

**Step:** 1B–1D (gebündelt in einem Checkpoint: Speicher-Schicht und Engine hängen zusammen)

**Status:** `PENDING_CHECKS`

Umgesetzt: Sicherung pro Platz (`pocketlings.backup.v1.<slot>`, altes Format wird übernommen), Lesen mit `parseSaveData` (beschädigte Sicherung wird verworfen), „Weiterspielen“ wählt den neuesten Stand aus Server und Sicherungen, Löschen entfernt die Sicherung des Platzes, neues Spiel räumt die Sicherung des Platzes ab, Titelbildschirm liest den Sicherungsstatus bei jedem Render.

0A verifiziert (Commit `d8bd8b687da35c62ad3be37db823b31c930f523b`, Remote-SHA gleich). 1A: `src/db/index.ts` nutzt `getDb()` (lazy); Routen liefern ohne `DATABASE_URL` 503 „Datenbank nicht konfiguriert“ statt Build-Crash.

Repo ins Root übernommen (Vorlage-Dateien ersetzt, `STATE.md` des Base-Audits nach `docs/state-archive/` archiviert). Baseline gemessen, siehe CHECKS.

### NEXT STEP

Commit `0A`, Push nach `arena_dev_Claude9E`, Remote-SHA prüfen. Danach Step 1A: `src/db/index.ts` lazy machen.

### LAST CHANGES

#### FILES

- **`STATE.md`** (0A): Live-Zustand dieses Tasks.
- **`docs/state-archive/STATE-audit-arena_dev.md`** (0A): Archivierter Audit-Stand der Base (unverändert).
- Projektdateien aus `arena_dev` (0A): unverändert übernommen.

#### COMPLETED STEPS

- Keine (0A wartet auf Push-Verifikation).

### CHECKS

| UTC | Step | Commit | Command or procedure | Result | Evidence |
|---|---|---|---|---|---|
| 2026-12-31 | 0A | `THIS` | `npm run typecheck` | PASS | `tsc --noEmit` ohne Fehler. |
| 2026-12-31 | 0A | `THIS` | `npm run lint` | FAIL | 5 Fehler, 12 Warnungen (`set-state-in-effect`, ungenutzte eslint-disable). |
| 2026-12-31 | 0A | `d8bd8b6` | `npm run build` | FAIL | `Error: DATABASE_URL is required` beim Sammeln der Seitendaten von `/api/health` (`src/db/index.ts:7`). |
| 2026-12-31 | 0A | `d8bd8b6` | Push `arena_dev_Claude9E` + `git ls-remote` | PASS | Remote-SHA `d8bd8b68…` = lokaler HEAD. |
| 2026-12-31 | 1A | `134d689` | `npm run typecheck` | PASS | `tsc --noEmit` ohne Fehler. |
| 2026-12-31 | 1A | `134d689` | `npm run build` (ohne DATABASE_URL) | PASS | Route-Liste vollständig, Exit 0. |
| 2026-12-31 | 1A | `134d689` | `next start`, `/api/health`, `/api/saves?owner=…`, `/` | PASS | 503 “not-configured”, 503 “Datenbank nicht konfiguriert.”, Startseite 200. |

## PROBLEMS/LIMITS

- Build bricht ab, weil die Datenbank beim Import Pflicht ist (Ursache für Step 1A). Reproduktion: `npm run build` ohne `.env.local`.
- Kein PostgreSQL in der Sandbox; Server-Speicherung nicht live testbar, nur der Fallback.
- Der Auftrag „Pocketings im Pokémon-Stil“ ist im Base-Stand größtenteils vorhanden (Biome, Dörfer, Leuchtturm, Wetter, Jahreszeiten, Grafik-Presets). Lücken werden in `TODO.md` dokumentiert.

## COMMITS

- **`134d689198684dd8388d5ad5667418af315d792f`:** 1A: Datenbank lazy (`getDb`), 503 ohne `DATABASE_URL`, Build grün.
- **`d8bd8b687da35c62ad3be37db823b31c930f523b`:** 0A: Repo ins Root, Task-Start, Archiv des Base-Audits.
- **`25259570d56b018b007057fef2f1cb4a278e106c`:** Base `arena_dev`.
