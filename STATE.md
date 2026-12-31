# STATE.md
Part of the Skill: arena-wa-state

## GIT

**Repo:** `https://github.com/MRGG-05/pocketlings.git`

**Base Branch:** `arena_dev` at `d8a166cdf383055aa9328dda12a2d04eb2dd7ceb`

**Session Branch:** `arena_dev_Claude9E_2` (angefordert war `arena_dev_Claude9E`; siehe PROBLEMS/LIMITS)

**Last Successful Commit:** `3c168af`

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
   - [ ] *3A: Dünen, Fels, Gras, Himmel (Wüste/Canyon geprüft; Gegenlicht- und Laub-Fix noch nicht angesehen)*
   - [ ] *3B: Feindetails, 200 % Skalierung, Regenregionen, Donner, Titelbild (umgesetzt, Sichtprüfung offen)*
4. [ ] *Part 4: Doku und Abschluss*
   - [ ] *4A: HANDOFF, README, CLAUDE, DESIGN, TODO; Endprüfung*

## DETAILS

### CURRENT PART/STEP

**Step:** 3B

**Status:** `PENDING_CHECKS`

3B umgesetzt; typecheck, lint, build grün. Sichtprüfung der letzten Grafik-Änderungen fehlt.

### NEXT STEP

Neues Aussehen der 26 Pocketlings (Issues #4, #8, #10), sobald der User im Chat startet. Danach bzw. unabhängig: HANDOFF.md, CLAUDE.md, TODO.md schreiben.

### LAST CHANGES

#### FILES

- **`engine.ts`, `environment.ts`** (3B): Donner, Meldung und 1 Spieltag je Jahreszeit.
- **`README.md`, `DESIGN.md`** (4A, teilweise): Handbuch und Design-Schema.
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
| 2026-12-31 | 3B | `3728604` | `npm run typecheck`, `lint`, `build` | PASS | Keine Fehler; dist/index.html 1,9 MB. |
| 2026-12-31 | 2A | `88bdf04` | Headless-Speichertest | PASS | 5/5, 0 API-Anfragen, 0 Fehler. |
| 2026-12-31 | 2B | `88bdf04` | `npm run lint && npm run typecheck && npm run build` | PASS | 0 Probleme. |
| 2026-12-31 | 1A | `8e1b66a` | Build + Screenshots | PASS | 8 Regionen gerendert. |

## PROBLEMS/LIMITS

- Zwei Agenten nutzen die ID Claude9E (`arena_dev_Claude9E`, `_2`). Priorität laut User-Issue #8: alles gleich (neue Grafik, neues Aussehen der Pocketlings, detailreichere Map), nur Aufträge für Claude9E. Arbeits-Reihenfolge laut #10: Aussehen, mehr Pocketlings, Map, Grafik. #9 weicht ab (Speichern zuerst); vom User nicht bestätigt. Ersetzt die Reihenfolge aus #6/#7.
- `HANDOFF.md` ist veraltet (Stand Audit); `CLAUDE.md` und `TODO.md` fehlen, README verlinkt sie bereits.
- Sandbox-Reset am 31.12.: `.git` verloren und aus dem Remote wiederhergestellt; Arbeitsdateien blieben erhalten.
- `arena_dev_Claude9E` gehört einem parallel laufenden Agenten; nicht überschreiben.
- Headless-Browser kann WebGPU nicht anzeigen; Tests laufen mit WebGL2.
- GitHub-Token wurde im Chat geteilt; nicht im Repo. Nach der Session erneuern.

## COMMITS

- **`THIS`:** 3B: nur STATE, Priorität aus #8/#10 nachgetragen.
- **`3728604`:** 3B: Donner, Jahreszeiten, README, DESIGN.
- **`3c168af`:** 3A/3B: Gegenlicht, Laub, Regenregionen, Feindetails, Titelbild.
- **`88bdf04`:** 2A/2B/3A: Speichern repariert, Audit-Fixes, Grafik-Korrekturen.
- **`8e1b66a`:** 1A: Vite-Standalone-Build, STATE Session 2.
