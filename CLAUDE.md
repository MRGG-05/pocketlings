# CLAUDE.md – Arbeitsanleitung für Claude-Agenten

Dieses Projekt ist „Pocketlings“, ein 3D-Monstersammelspiel im Browser (Next.js 16, React 19,
three.js 0.188 mit WebGPU und WebGL2-Rückfall, Tailwind 4, optional PostgreSQL via Drizzle).

## Pflichtlektüre vor jeder Arbeit

1. `STATE.md` (aktueller Stand, nächster Schritt)
2. `HANDOFF.md` (Übergabe, Prüfstand, offene Punkte)
3. `skills/arena-wa-state/SKILL.md` (Git-Ablauf in Schritten)
4. `AGENTS.md` (Next.js-spezifische Hinweise)

## Befehle

```bash
npm run dev        # Entwicklungsserver, http://localhost:3000
npm run typecheck  # TypeScript, muss grün sein
npm run lint       # ESLint, muss grün sein (0 Fehler, 0 Warnungen)
npm run build      # Produktions-Build, muss ohne DATABASE_URL grün sein
```

## Regeln

- **Build darf nicht von einer Datenbank abhängen.** Datenbankzugriff nur über `getDb()`
  (`src/db/index.ts`). Routen fangen `DatabaseUnavailableError` und antworten mit 503.
- **Speichern:** Lokale Sicherung pro Platz über `src/game/core/saves.ts`. Gelesene Daten immer
  mit `parseSaveData` prüfen. Löschen muss Server und lokale Sicherung gemeinsam entfernen.
- **Keine `setState` synchron in `useEffect`** (Lint-Regel `react-hooks/set-state-in-effect`).
  Stattdessen Zustand im Render anpassen oder einen externen Store (`useSyncExternalStore`) nutzen.
- **Keine ungenutzten `eslint-disable`-Kommentare** stehen lassen.
- **Keine Geheimnisse** (Tokens, Passwörter, `DATABASE_URL`) in Dateien oder Commits.
- **Grafik:** Neue Effekte immer über die Grafik-Einstellungen (`settings.ts`) schaltbar machen.
- **Sprache:** Oberfläche und Doku auf Deutsch. Der Nutzer ist Programmier-Anfänger: kurz,
  konkret, Fachbegriffe erklären.

## Git-Ablauf (Kurz)

- Session-Branch: `arena_dev_Claude9E`, nie direkt auf `arena_dev` pushen.
- Pro Schritt: `STATE.md` aktualisieren → Commit mit Schritt-ID → Push → Remote-SHA mit
  `git ls-remote` gegen `git rev-parse HEAD` prüfen → Checks auf dem gepushten Stand.
- Push mit Token nur per URL für diesen Befehl, nie in `.git/config` speichern.
- Kein Force-Push, kein Merge, kein PR ohne ausdrückliche Freigabe.

## Dateien für Doku

- `README.md`: Anleitung für Spieler und Entwickler
- `HANDOFF.md`: Übergabe an den nächsten Agenten
- `DESIGN.md`: Design-Schema (Farben, Stil, Grafik-Stufen)
- `TODO.md`: offene Schritte und Auftragsabgleich
- `STATE.md`: Fortschritt im Skill-Format
