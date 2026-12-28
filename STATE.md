# STATE.md

## GIT

**Repo:** `https://github.com/MRGG-05/pocketlings.git`

**Base Branch:** `arena_dev` at `25259570d56b018b007057fef2f1cb4a278e106c`

**Session Branch:** `arena_dev_claude-A7`

**Last Successful Commit:** `01e9a03ffdee72e6a963a2082ad866c4a897ef98`

**Remote:** `origin`

**Pull Request:** Not opened. Not requested; leave for review.

## TASK DESCRIPTION

**Session Number:** 1

**Goal:** "Pocketlings" - 3D-Monsterfang-Spiel im Anime-Stil (eigene Figuren, kein Pokémon-Material), Next.js + three.js WebGPU (WebGL2-Fallback), Speichern in PostgreSQL. UI auf Deutsch. Vorgabe des Nutzers: nicht rückfragen.

**Scope and exclusions:** Landschaften (Wiesen, Canyons, Gebirge, Wälder, Flüsse/Seen/Meer, Wüste, Vulkan), Dörfer, Stadt, Leuchtturm, Wetter + Jahreszeiten, Grafikeffekte, erweiterte Grafikeinstellungen, Doku (HANDOFF, README, CLAUDE, DESIGN, TODO).

**Acceptance criteria:** Spiel startet im Browser, Welt begehbar, Pocketlings kämpfen/fangen, Spielstand speicherbar.

**Required checks:** `npx next typegen`, `tsc --noEmit`, `npm run build`, Headless-Screenshot.

## TODO PROGRESS LIST

1. [x] *Part 1: Setup*
   - [x] *1A: Repo, Branch, Template, Plan*
2. [x] *Part 2: Spiel*
   - [x] *2A: Welt, Atmosphäre, Rendering*
   - [x] *2B: Spieler, Pocketlings, Kampf, UI, Speichern*
3. [ ] *Part 3: Qualität*
   - [ ] *3A: Visuelle Prüfung und Grafikpolitur*
4. [ ] *Part 4: Abschluss*
   - [ ] *4A: Doku und Release-Checks*

## DETAILS

### CURRENT PART/STEP

**Step:** 3A

**Status:** `PENDING_CHECKS`

SSGI, Zielanzeige, Champion, Leak- und Eingabefixes, Felstextur, Kampfkamera.

### NEXT STEP

E2E-Skript und Screenshots am gepushten Stand.

### LAST CHANGES

#### FILES

- **`STATE.md`** (1A): Plan und Wiederaufnahmepunkt.

#### COMPLETED STEPS

- 2A: verifiziert an `01e9a03ffdee72e6a963a2082ad866c4a897ef98`
- 2B: verifiziert an `01e9a03ffdee72e6a963a2082ad866c4a897ef98`


### CHECKS

| UTC | Step | Commit | Command or procedure | Result | Evidence |
|---|---|---|---|---|---|
| 2026-12-28 05:00 | 2B | `01e9a03ffdee72e6a963a2082ad866c4a897ef98` | npm run build + Headless-Screenshots + E2E-Skript | PASS | tsc/Build grün, Wollblitz gefangen, DB-Team 2 | |

## PROBLEMS/LIMITS

- Push braucht einen Token, den der Nutzer im Auftrag genannt hat. Nie in Dateien oder Remote-URLs schreiben.

## COMMITS

- **`THIS`:** 3A: PENDING_CHECKS
- **`926a75a65171b6f2bd323cc055f9679cd9795553`:** 2B: VERIFIED
- **`01e9a03ffdee72e6a963a2082ad866c4a897ef98`:** 2B: PENDING_CHECKS
- **`7a75b3690dac3b49c744884ad4d9d809eb2e9192`:** 1A: Plan und Template.
