# CLAUDE.md – Agent-Handbuch für Pocketlings

Dieses Dokument richtet sich an KI-Agenten, die am Projekt arbeiten.

## Projekt in Kürze

- Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS 4.
- Three.js 0.188 über `three/webgpu` (WebGPURenderer mit WebGL-2-Fallback).
- PostgreSQL über Drizzle ORM (`src/db/`). Schema in `src/db/schema.ts`.
- Alle Inhalte sind original. Keine fremden Figuren, Assets oder Namen übernehmen.

## Git-Regeln

- Basis: `arena_dev` (Commit `25259570d56b018b007057fef2f1cb4a278e106c`).
- Arbeitsbranch: `arena_dev_claude-A8`. Nie direkt auf die Basis pushen.
- Push-Token: Er wird vom Auftraggeber pro Befehl übergeben und darf NIEMALS in Dateien, `.git/config`, STATE.md oder Commits stehen. Die Remote-URL bleibt ohne Token.
- Vor dem Push: `git ls-remote` prüfen, Remote-SHA gegen lokales HEAD vergleichen.
- Kein Force-Push, keine Hooks umgehen.

## Arbeitsmethode (Skill `arena-wa-state`)

- Lies zuerst `STATE.md`, dann `HANDOFF.md`. Ohne Erlaubnis nichts veröffentlichen.
- Ein Schritt = ein Commit. Vor dem Commit: `STATE.md` mit `THIS`-Markierung aktualisieren.
- Nach dem Push: Remote-SHA prüfen, dann Checks ausführen, dann einen State-only-Receipt schreiben.
- Guard: `python3 skills/arena-wa-state/scripts/checkpoint.py staged|verify --base arena_dev --session arena_dev_claude-A8 --remote origin`.

## Validierung (vor Abschluss Pflicht)

```
npx next typegen
npm exec tsc -- --noEmit --pretty false
npm run build
```
Danach `build_and_start`. Es muss den Healthcheck `/api/health` bestehen.

## Dateiübersicht

| Datei | Verantwortung |
|---|---|
| `src/game/noise.ts` | Seeded Rauschen, fBm, PRNG |
| `src/game/world.ts` | Biome, Höhenfeld, Landmarken, Flüsse, Schlucht, See, Vulkan |
| `src/game/terrain.ts` | Terrain-Mesh mit Vertex-Farben, Detailtextur (Bump), Wasser |
| `src/game/props.ts` | Instanzierte Bäume, Blumen, Felsen, Kakteen, Häuser, Leuchtturm, Lava |
| `src/game/field.ts` | Grasfelder (Begegnungszone), Trainer-Avatar |
| `src/game/environment.ts` | Tageszeit, Sonne, Himmel, Nebel, Wetter, Wolken, Regen/Schnee, Jahreszeiten, Nässe |
| `src/game/engine.ts` | Renderer, Szene, Kamera, Bewegung, Begegnungen, Anwendung der Grafikeinstellungen |
| `src/game/settings.ts` | Qualitätsstufen, Wetter-/Jahreszeit-Labels, localStorage |
| `src/game/species.ts` | Kreaturen, Typen, Typtabelle, Begegnungstabellen |
| `src/game/battle.ts` | Reine Kampfregeln (keine UI, keine three.js-Abhängigkeit) |
| `src/game/save.ts` | Client-Speicherung (Profil-ID, fetch/put/delete) |
| `src/game/saveValidation.ts` | Serverseitige Validierung von Spielständen |
| `src/app/api/save/route.ts` | GET/PUT/DELETE für Spielstände |
| `src/components/PocketlingsGame.tsx` | Spielshell, Zustände, Speicherfluss |
| `src/components/BattleOverlay.tsx` | Kampfbildschirm |
| `src/components/ControlPanel.tsx` | Umwelt- und Grafikpanel |

## Konventionen

- Dateien in `src/game/` importieren kein React. `settings.ts`, `battle.ts`, `species.ts` und `save.ts` bleiben frei von three.js, damit sie bei SSR sicher geladen werden können.
- three.js wird nur clientseitig geladen (dynamischer Import in `PocketlingsGame.tsx`).
- UI-Texte auf Deutsch. Code-Kommentare auf Englisch.
- Keine Dateien in der Repo-Wurzel außer den Konfigurationen, `README.md`, `CLAUDE.md`, `DESIGN.md`, `TODO.md`, `HANDOFF.md`, `STATE.md`.
- Keine neuen Pakete ohne `install_npm_packages`. `package.json` nicht von Hand ändern.

## Bekannte Fallstricke

- Ein Canvas kann nur einen Kontexttyp halten. Beim Fallback wird ein neues Canvas erzeugt.
- `setPixelRatio` und Schatten-Map-Größe müssen nach Änderungen angewendet werden (siehe `applySettings`).
- Sonne und Schatten folgen dem Fokuspunkt. Die Schattenkamera ist ±110 Einheiten groß.
- `tsconfig.json` wird von `next build` verändert. Die Datei gehört zum Commit.
