# Handoff – Pocketlings (Next.js)

Stand: Session 1 auf Branch `arena_dev_Claude9E` (Basis `arena_dev` @ `2525957`).
Dieses Dokument übergibt das Projekt an den nächsten Agenten. Der Verlauf steht in `STATE.md`.

## 1. Worum es geht

Ein 3D-Monstersammel-Spiel im Browser im Pokémon-Stil (Next.js, three.js). Man läuft in einer
offenen Welt herum, fängt Pocketlings, kämpft gegen Trainer und wilde Kreaturen und sammelt vier
Siegel. Spielstände liegen auf dem Server (PostgreSQL, optional) und zusätzlich lokal
im Browser.

## 2. Start & Befehle

```bash
npm install
npm run dev        # http://localhost:3000
npm run typecheck  # grün
npm run lint       # grün (0 Fehler, 0 Warnungen)
npm run build      # grün, auch ohne DATABASE_URL
```

- Nicht `next build` laufen lassen, während `next dev` auf demselben `.next` läuft.
- Datenbank optional: `.env.local` mit `DATABASE_URL=...` (wird von `.gitignore` ignoriert).
  Ohne Datenbank antwortet die API mit 503 und das Spiel speichert lokal.

## 3. Aufbau

| Pfad | Inhalt |
|---|---|
| `src/game/core/engine.ts` | Zentrale Engine: Schleife, Modi, Speichern/Laden, Kämpfe, NPCs, Quests |
| `src/game/core/saves.ts` | Server-API-Aufrufe, lokale Sicherung pro Platz, Geräte-Kennung |
| `src/game/core/settings.ts` | Grafik-Presets und Einstellungen |
| `src/game/world/` | Gelände, Wasser, Himmel, Umgebung (Wetter/Jahreszeit), Flora, Bauten, Partikel |
| `src/game/creatures/`, `entities/` | Figuren, Pocketlings-Modelle, Spieler, Bevölkerung |
| `src/game/data/` | Arten, Attacken, Items, Elemente, NPCs |
| `src/components/ui/` | HUD, Kampf-UI, Menü, Dialoge, Overlays, Einstellungen, Touch |
| `src/app/api/` | `/api/saves` (GET, PUT), `/api/saves/[id]` (GET, DELETE), `/api/health` |
| `src/db/` | Drizzle-Schema, lazy Verbindung `getDb()`, automatisches Anlegen der Tabellen |
| `src/lib/save-validation.ts` | Prüfung hochgeladener und lokaler Spielstände (`parseSaveData`) |
| `docs/state-archive/` | Archivierter Audit-Stand der Basis |

## 4. Erledigt in dieser Session (Branch `arena_dev_Claude9E`)

- **Build repariert (1A):** Die Datenbank wird erst beim ersten Zugriff geöffnet (`getDb()`).
  Ohne `DATABASE_URL` läuft der Build durch, die API antwortet mit 503 und klarer Meldung.
- **Spielstände (1B–1D):**
  - Lokale Sicherung pro Spielplatz (`pocketlings.backup.v1.<slot>`). Altes Format wird übernommen.
  - Sicherung wird beim Lesen mit `parseSaveData` geprüft; kaputte Einträge werden entfernt.
  - Löschen entfernt Server-Eintrag und lokale Sicherung des Platzes.
  - „Weiterspielen“ nimmt den neuesten Stand (Server oder Sicherung).
  - Neues Spiel auf einem Platz räumt dessen alte Sicherung ab.
  - Titelbildschirm liest den Sicherungsstatus bei jedem Render (kein veralteter Knopf mehr).
- **Lint (2A–2B):** Vier `set-state-in-effect`-Fehler umgebaut (Zustand im Render angepasst,
  `useSyncExternalStore` für Touch). Zwölf ungenutzte eslint-disable-Kommentare entfernt.

## 5. Prüfstand

| Check | Ergebnis (Stand letzter Commit) |
|---|---|
| `npm run typecheck` | PASS |
| `npm run lint` | PASS (0 Fehler, 0 Warnungen) |
| `npm run build` ohne DATABASE_URL | PASS |
| `/api/health`, `/api/saves` ohne DB | 503 mit Meldung (geprüft mit `next start`) |
| Manuelles Spielen im Browser (Löschen, Weiterspielen, kaputte Sicherung) | **BLOCKED** – kein Browser in der Sandbox |
| Echte PostgreSQL-Speicherung | nicht geprüft (keine Datenbank vorhanden) |

**Wichtig für den nächsten Agenten:** Die Speicher-Änderungen aus 1B–1D sind gebaut und
typgeprüft, aber noch nicht im Spiel getestet. Bitte zuerst manuell prüfen (siehe Abschnitt 7).

## 6. Offene Punkte (aus dem Audit der Basis)

Vollständige Liste mit Dateien, Zeilen und Lösungen: `docs/state-archive/STATE-audit-arena_dev.md`
und die Funde im Original-`HANDOFF.md` der Basis. Offen sind:

- **Sollte (5–11):** Save-Validierung verschärfen (Attacken-IDs, Level ≤ 60, Duplikate, Grenzen);
  `keepalive` bei großen Ständen (64-KB-Grenze); Slot-Race im Neues-Spiel-Dialog;
  Kampf (Gegner-PP, Fluchtchance, doppelter Siegel-Ton); Touch-Joystick beim Abbauen;
  `refreshSaves` leert die Liste bei Fehler.
- **Nice to have (12–19):** Quest-Texte, NPC-Marker, Escape im Modal, Audio, Grafik-Regler
  (`applySettings` baut bei jeder Änderung neu), API-Kleinigkeiten, Evolution nach dem Laden
  (`continueGame` prüft keine Entwicklungen), fehlendes Titelbild `/images/keyart.jpg`.

Details und Auftragsabgleich: `TODO.md`.

## 7. Nächste Schritte (in dieser Reihenfolge)

1. Manuell im Browser prüfen (ca. 10 Minuten bei `npm run dev`):
   neues Spiel auf Platz 1 → speichern → Seite neu laden → „Weiterspielen“;
   Platz 1 löschen → „Weiterspielen“ darf nicht mehr auftauchen.
   Bei Fehler: `STATE.md` aktualisieren, Ursache im Code suchen, neuer Commit.
2. Sollte-Funde 5–11 abarbeiten (je ein Schritt, je ein Commit).
3. Danach `TODO.md` Abschnitt „Auftragsabgleich“ angehen.

## 8. Hinweise für den nächsten Agenten

- Der Nutzer ist Programmier-Anfänger. Auf Deutsch antworten, kurze Sätze, Fachwörter beim
  ersten Auftauchen erklären. Am Ende: was gemacht, was der Nutzer tun kann, wie man es rückgängig macht.
- Git-Ablauf: Skill `skills/arena-wa-state/SKILL.md`. Jeder Schritt: STATE.md, Commit, Push,
  Remote-SHA prüfen. Kein Merge in `arena_dev` ohne Freigabe.
- Keine Geheimnisse ins Repo. Der Token steht nur in der Anfrage des Nutzers, nie in Dateien oder Commits.
- `localStorage`-Schlüssel: `pocketlings.backup.v1.<slot>`, `pocketlings.owner.v1`, `pocketlings.settings.v1`.
- Die Branches `arena_dev_claude-*` und `arena_dev_Claude*` anderer Agenten nicht anfassen.
