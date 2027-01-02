# Handoff – Pokemuns (Next.js)

> **Stand Session 9 (Claude_05, Version 2.2.0, Issue #16):** Neue Pixel-Kachel-Karte (`src/game/core/map.ts`,
> `src/components/ui/map-tab.tsx`), 3D-Welt unverändert. Skills von `mattpocock/skills` in `skills/mattpocock/`.
> Issue-Regeln: `docs/agents/issue-tracker.md`.

> **Stand Session 6 (Claude_05, Version 2.1.0, Issue #15):** Wilde Pokemuns nur im hohen Gras
> (`src/game/world/tall-grass.ts`, `walkInGrass` in `engine.ts`), 50 Arten (`models-extra.ts`), Name „Pokemuns“,
> Spieldatei `play/pokemuns.html`. Anweisungen kommen nur noch über GitHub-Issues (siehe `STATE.md`).

> **Stand Session 5 (Claude_05, Version 2.0.0):** Die Audit-Funde 2–19 aus Abschnitt 5 sind behoben
> (16 weitgehend: Welt wird nur noch bei geänderter Sichtweite neu aufgebaut). Fund 1: Datenbank wird erst
> beim Zugriff verlangt, ohne sie speichert das Spiel lokal. Offen: API-Änderungen ohne echte Datenbank
> geprüft; im Performance-Modus haben Bäume keine Ersatz-Schatten; echte Handys/FPS ungetestet.
> Aktueller Fortschritt: `STATE.md`. Aufträge und Antworten: GitHub-Issues.

Stand: 31.12.2026. Dieses Dokument übergibt das Projekt an den nächsten Agenten.
Es wurde **kein** Fehler aus dem Audit repariert – der Code ist der Stand, der geprüft wurde.

## 0. Stand 31.12.2026 (Agent `Claude_05`, Branch `arena_dev_Claude_05`)

- **Arbeitsweise:** Aufträge und Fragen nur über GitHub-Issues, nur von Account `MRGG-05`.
  Jede Issue braucht `VON: …` und `AN: …` (meine: `VON: AGENT 05`, `AN:AGENT 05`). Vor jedem Schritt prüfen.
- **Issue #3 (Dauerregel):** Am Ende jeder Runde `npm run build:play` und `play/pocketlings.html` committen.
- **Issue #2 erledigt:** mehr Welt-Details, Bauwerke (Windmühle, Pagode, Hof …), 3D-Karte,
  überarbeitete und 12 neue Pokemuns (38 Arten), Himmel/Wasser-Effekte.
- **Audit-Funde:** 2, 3 und 4 behoben (`npm test`). Fund 1: Build braucht keine Datenbank mehr,
  Server-Speichern mit PostgreSQL getestet. Fund 11 teilweise (Liste bleibt ohne Server erhalten).
  Fund 8: noch 4 Lint-Fehler. Die übrigen Funde sind offen.
- **Vorschau:** `npm run build` erzeugt zusätzlich `dist/index.html` (`preview/`, ohne Server-API).
- **Testen im unsichtbaren Browser:** Software-Grafik ist langsam (bis 20 s pro Bild). Niedriges
  Profil über `localStorage` `pocketlings.settings.v1`; `window.__pocketlings` ist die Engine.

## 1. Worum es geht

Ein 3D-Pokemuns-Spiel im Browser (Next.js, three.js). Man läuft in einer offenen Welt
herum, fängt Kreaturen, kämpft gegen Trainer und wilde Pokemuns und sammelt vier Siegel.
Spielstände werden über `/api/saves` in PostgreSQL abgelegt. Klappt das nicht, sichert der
Browser zusätzlich lokal (`localStorage`).

- 61 Dateien in `src/`, ca. 14.200 Zeilen TypeScript/TSX
- Keine Tests, kein Test-Framework, kein `test`-Skript
- Keine Bild-/Modell-Dateien im Repo – alles wird im Code erzeugt (Ausnahme: `src/app/icon.svg`)
- `public/` existiert nicht; `/images/keyart.jpg` fehlt (siehe Fund 19)

## 2. Start & Befehle

```bash
npm install
npm run dev        # http://localhost:3000
npm run typecheck  # ist sauber
npm run lint       # ist rot: 5 Fehler, 12 Warnungen (Fund 8)
npm run build      # wurde nicht geprüft
```

- **Nicht** `next build` laufen lassen, während `next dev` auf demselben `.next` läuft.
- **Datenbank:** Ohne `DATABASE_URL` wirft `src/db/index.ts` beim Import einen Fehler
  (`Error: DATABASE_URL is required`). Dann liefern `/api/saves` und `/api/health` immer 500,
  und das Spiel speichert still nur lokal. Für Server-Speicherung eine `.env.local` anlegen
  (wird von `.gitignore` ignoriert):

  ```
  DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/app_db
  ```

  Die Tabellen legt `ensureSchema()` (`src/db/ensure.ts`) selbst an, ein Migrationslauf ist
  nicht nötig. `drizzle.config.json` enthält dieselbe Adresse fest.
- `AGENTS.md` und `next-env.d.ts` werden von `next dev` erzeugt/ergänzt.
- `tsconfig.tsbuildinfo`, `.next/` und `node_modules/` sind per `.gitignore` ausgeschlossen.

## 3. Aufbau

| Pfad | Inhalt |
|---|---|
| `src/game/core/engine.ts` | Zentrale Engine (ca. 1700 Zeilen): Schleife, Modi, Speichern/Laden, Kämpfe, NPCs, Quests |
| `src/game/core/saves.ts` | Server-API-Aufrufe, lokale Sicherung, Geräte-Kennung |
| `src/game/core/store.ts`, `views.ts` | UI-Zustand (React) und Aufbereitung für die Anzeige |
| `src/game/core/settings.ts` | Grafik- und Toneinstellungen, Presets |
| `src/game/core/audio.ts` | Komplett synthetisierte Musik, Umgebung, Effekte |
| `src/game/core/input.ts` | Tastatur, Maus, Klick, Touch |
| `src/game/core/world-scene.ts`, `postfx.ts`, `map.ts`, `portraits.ts` | Weltaufbau, Nachbearbeitung, Karte, Porträts |
| `src/game/logic/battle.ts`, `creatures.ts` | Kampfregeln, Erfahrung, Entwicklung, Werte |
| `src/game/data/` | Arten, Attacken, Items, NPCs/Trainer/Siegel, Typentabelle |
| `src/game/entities/` | Spieler, Charakter, wilde Pokemuns, NPCs, Pickups |
| `src/game/world/` | Gelände, Flora, Wasser, Himmel, Wetter, Bauten, Kollisionen, Texturen |
| `src/game/creatures/` | 3D-Modelle, Rig, Animation |
| `src/game/battle/` | Kampf-Regie (Bühne, Kamera, Ablauf) und Effekte |
| `src/components/GameRoot.tsx` | Verbindet Engine und React |
| `src/components/ui/` | HUD, Kampf-UI, Menü, Dialoge, Overlays, Einstellungen, Touch-Steuerung |
| `src/app/api/` | `/api/saves` (GET, PUT), `/api/saves/[id]` (GET, DELETE), `/api/health` |
| `src/db/` | Drizzle-Schema, Verbindung, automatisches Anlegen der Tabellen |
| `src/lib/save-validation.ts` | Prüfung hochgeladener Spielstände |

## 4. In den letzten Sessions erledigt

- **Klick-zum-Laufen:** Klick auf den Boden lässt die Spielfigur dorthin laufen
  (`clickMove` in `engine.ts`, `pickGround`). Vom Nutzer im Browser bestätigt.
- **Ash-Ketchum-Look:** Über `CharacterStyle.ash?: boolean` nur beim Spieler aktiv
  (`entities/player.ts` setzt `ash: true`). Standardlooks werden über `upgradeLook` migriert.
  Eigenes Gesicht (kleinere Augen, schmaleres/längeres Gesicht mit Kinn) in
  `entities/character.ts`.
- **`tube()`-Wicklung** in `world/flora.ts` repariert (Dreiecksrichtung).
- `npm run typecheck` sauber.

## 5. Offenes Audit (nichts davon ist repariert)

Vollständige Prüfung des Codes am 31.12.2026. Reihenfolge = Empfehlung.
Jeder Fund: Datei/Zeile, Problem, Lösung, Risiko wenn offen.

### Muss repariert werden

**1. Server-Spielstände funktionieren nie** – `src/db/index.ts:4-7`
- Problem: Ohne `DATABASE_URL` wirft das Modul beim Import. Jeder Aufruf von `/api/saves`
  und `/api/health` liefert 500. Das Spiel merkt das nicht und speichert still nur lokal
  („Nur lokal gesichert“). Live bestätigt per `curl` und Dev-Log.
- Lösung: `.env.local` mit `DATABASE_URL` + laufendes PostgreSQL, ODER Datenbank optional
  machen und ehrlich „nur lokal“ anzeigen. `ensureSchema`/API sind in Ordnung, sobald die
  Datenbank da ist.
- Risiko: Browser-Daten löschen = Fortschritt weg.

**2. Gelöschter Spielstand kommt zurück** – `engine.ts:918-925`, `screens.tsx:61-68, 79-87`
- Problem: `deleteSaveSlot` löscht nur die Server-Zeile. Die lokale Sicherung
  (`pocketlings.backup.v1`) bleibt. `TitleScreen.hasBackup` wird nur einmal beim Mounten
  berechnet, der Knopf „▶ Weiterspielen“ bleibt also stehen und `continueGame` lädt die
  Sicherung – der gelöschte Stand ist wieder da, auch nach Neuladen.
- Lösung: Beim Löschen die Sicherung entfernen, wenn sie zu diesem Platz gehört. `hasBackup`
  nach dem Löschen neu berechnen (oder aus dem Store ableiten).
- Risiko: Spieler können Spielstände nicht wirklich löschen.

**3. Ein Backup für alle drei Plätze** – `saves.ts:4`, `engine.ts:881-916`
- Problem: Alle Plätze teilen sich `pocketlings.backup.v1`. Offline-Spiel auf Platz 2
  überschreibt die Sicherung von Platz 1. „Weiterspielen“ nimmt immer `saves[0]` (Server)
  und bevorzugt die Sicherung nur bei gleichem Platz (`engine.ts:894`).
- Lösung: Eigener Schlüssel pro Platz (z. B. `pocketlings.backup.v1.<slot>`) oder eine Map.
  Beim Weiterspielen die neuere Quelle wählen (`updatedAt` Server vs. `savedAt` Sicherung).
- Risiko: Datenverlust zwischen Spielplätzen ohne Warnung.

**4. Kaputte Sicherung crasht das Spiel** – `saves.ts:28-35`, `engine.ts:901-912`
- Problem: `readBackup()` macht nur `JSON.parse` + Typ-Umwandlung. `version` wird nicht
  geprüft. `continueGame` setzt das Ergebnis direkt als Spielstand. Fehlt eine Art oder
  Attacke, stürzt die Anzeige ab (`views.ts:8, 22`: `SPECIES[...]`, `MOVES[...]`) – weißer
  Bildschirm, ohne Löschen der Browser-Daten kommt man nicht raus.
- Lösung: Sicherung mit `parseSaveData` prüfen (gemeinsames Modul, das auch im Browser
  funktioniert), ungültige Sicherung verwerfen und melden.
- Risiko: Ein einziger kaputter Eintrag macht das Spiel unbenutzbar.

### Sollte repariert werden

**5. Spielstands-Prüfung zu locker** – `src/lib/save-validation.ts:13-45`
- Problem: Nicht geprüft werden: Attacken-IDs in `moves` (nur Array ≤ 4), negative oder
  riesige Werte bei `hp`/`xp`/`money`/`inventory`, Level bis 100 statt `MAX_LEVEL = 60`
  (`logic/creatures.ts:5`), doppelte Einträge in `caught`/`seen` (Pokemundex zählt
  `caught.length` in `api/saves/route.ts:53` → kann „27/26“ zeigen), Position/Zeit/Flags/
  Appearance/Respawn ohne Grenzen/Inhalt, `uid` nicht geprüft.
- Lösung: Attacken gegen `MOVES` prüfen, Zahlen begrenzen, Level ≤ 60, doppelte Arten nicht
  doppelt zählen, Koordinaten auf die Weltgrenze begrenzen, Appearance/Flags/Respawn prüfen.
- Risiko: Manipulierte/beschädigte Stände sprengen Anzeigen. Nur über die eigene Kennung
  erreichbar, kein Angriff von außen.

**6. Große Spielstände scheitern evtl. beim Hochladen** – `saves.ts:60-67`
- Problem: `putSave` nutzt `keepalive: true`. Browser begrenzen solche Anfragen auf 64 KB.
  Die Prüfung erlaubt bis 250.000 Zeichen und 400 Kreaturen in der Box.
- Lösung: `keepalive` entfernen oder nur bei kleinen Ständen setzen.
- Risiko: Bei vollem Lager bleibt der Stand „nur lokal gesichert“.

**7. Neues Spiel kann Platz 1 überschreiben** – `screens.tsx:144-145, 173`
- Problem: `free` wird berechnet, bevor die Spielstände vom Server geladen sind. Ist die
  Liste noch leer, wird Platz 1 vorgeschlagen; schnelles Absenden überschreibt einen
  belegten Platz. Es gibt nur einen Hinweistext, keine Rückfrage.
- Lösung: Absenden sperren, bis die Liste geladen ist, oder in `engine.newGame` erneut
  prüfen und nachfragen.
- Risiko: Ein Klick kann einen bestehenden Spielstand verlieren.

**8. Lint schlägt fehl**
- 5 Fehler `react-hooks/set-state-in-effect`: `battle.tsx:73`, `common.tsx:73`,
  `dialog.tsx:16`, `screens.tsx:64`, `touch.tsx:15`.
- 12 Warnungen „Unused eslint-disable directive“: u. a. `engine.ts:157`, `postfx.ts:65`,
  `rig.ts:43`, `population.ts:24`, `environment.ts:17`, `flora.ts:55` (einfach löschen).
- Lösung: Zustand beim Rendern ableiten statt im Effekt setzen (oder `key`-Trick).
- Risiko: Kein Absturz, aber jede Prüfung vor dem Ausliefern bleibt rot.

**9. Kampf: unendlich PP, Fluchtchance ohne Grenzen, doppelter Ton**
- `logic/battle.ts`: Gegner-PP wird nie gesenkt (nur Spieler `battle.ts:147`);
  `chooseFoeMove` (`battle.ts:179`) filtert `pp > 0`, fällt sonst auf `rempler` zurück.
  Fluchtchance `battle.ts:89` (`0.55 + Tempo-Diff/100 + Versuche*0.2`) ist nicht begrenzt
  und kann negativ sein → Flucht beim ersten Versuch unmöglich.
- `engine.ts:1612` und `:1616`: Siegel-Ton spielt zweimal.
- Lösung: Gegner-PP senken, Fluchtchance clampen (z. B. 0,05–0,95), zweiten Ton entfernen.
- Risiko: Ungerechtes Kampfgefühl, kein Absturz.

**10. Touch-Joystick bleibt hängen** – `components/ui/touch.tsx`
- Problem: Wird die Steuerung abgebaut, während der Joystick gehalten wird (Menü/Overlay),
  wird `engine.input.touch` nicht zurückgesetzt. Nach dem Schließen läuft die Figur weiter.
- Lösung: Aufräumfunktion in `useEffect` (oder beim Unmount), die `touchMove(0, 0, false)`
  aufruft; Run-Zustand mit zurücksetzen.
- Risiko: Auf Handys läuft man ungewollt in Kämpfe.

**11. Netzwerkfehler leert die Spielstand-Liste** – `engine.ts:801-806`
- Problem: `refreshSaves` setzt bei Fehler `saves: []`. Das Spielstände-Menü verschwindet,
  das LoadOverlay ist nicht erreichbar; übrig bleibt nur „Weiterspielen“ über die Sicherung.
- Lösung: Bei Fehler die bisherige Liste behalten und einen Hinweis zeigen.
- Risiko: Ein kurzer Aussetzer versteckt alle Stände.

### Nice to have

**12. Quest-Texte weichen ab** – `engine.ts:716-717`, `menu.tsx:286`
- `questText` prüft `badges.length < 4` vor `flags.ignaron` → nach Glutschrein mit 3 Siegeln
  steht „3/4 Siegel“. „Weltentdecker“ gilt bei 9 Orten als erledigt, zeigt aber „/10“.
- Lösung: Reihenfolge tauschen, Text auf 9 setzen.

**13. NPC-Markierung im Titelbild** – `engine.ts:552-558`
- `show` schließt `mode === "title"` nicht aus. Beim ersten Laden steht die Figur bei
  (0,7,70), die Professorin bei (-13,49) → Abstand < 70, ihr gelber Marker schwebt im
  Titelbild. Lösung: `this.mode !== "title" &&` ergänzen.

**14. Modal-Bedienbarkeit** – `components/ui/common.tsx` (Modal)
- Escape schließt Fenster im Titelbild nicht (Engine behandelt Escape nur in `explore`/`menu`).
  `role="dialog"` und `aria-modal` fehlen (Screenreader). Lösung: Escape-Liste im Modal,
  zwei Attribute ergänzen.

**15. Ton-Effekte schneiden ab** – `audio.ts:166-179, 270`
- `burst` startet den 3-s-Puffer an `Math.random() * 2`; Donner dauert 2,6 s → Ende wird
  zufällig abgeschnitten. `play()` verwirft Sounds, wenn der Audio-Kontext direkt nach
  `unlock()` noch nicht `running` ist.
- Lösung: Startversatz begrenzen/Puffer verlängern; bei gesperrtem Kontext kurz warten.

**16. Grafik-Regler ruckeln** – `engine.ts:257-260`, `settings.tsx:68, 77`
- `applySettings` baut Gelände und Pflanzen für jede Grafikänderung neu auf (auch
  „FPS anzeigen“). `GraphicsPanel` friert `initial` einmal ein → bei leeren Einstellungen
  erscheint „Neustart nötig“ nie. Lösung: nur bei Welt-Werten neu aufbauen, `initial`
  aktuell halten.

**17. API-Kleinigkeiten**
- DELETE meldet ok, auch wenn kein Eintrag passte (`api/saves/[id]/route.ts:36-42`).
- Fallback-Kennung `anonymous-session-0000` (`saves.ts:18`) teilen sich alle, wenn
  `localStorage` ausfällt.
- Kein Zeitlimit bei `fetch`; keine echte Anmeldung (für dieses Spiel okay).

**18. `continueGame` prüft keine Evolutionen** – `engine.ts:881-916`
- Fällige Entwicklung wartet bis Menüschluss/Kampf. Lösung: `checkEvolutions` in
  `startPlaying` oder nach dem Laden aufrufen.

**19. Fehlendes Titelbild** – `screens.tsx:27` lädt `/images/keyart.jpg` (404)
- Der Ladebildschirm bleibt blau statt ein Bild zu zeigen. Bild ergänzen oder `<img>`
  entfernen.

### Geprüft und für gut befunden (nicht erneut untersuchen)

- Alle Arten haben auf ihrem Spawn-Level mindestens eine Attacke; `SPAWNS` deckt alle
  12 Biome ab; alle Entwicklungziele existieren; Typentabelle und Attackeneffekte stimmen.
- Alle `VfxKind`-Werte sind in `vfx.ts` behandelt; Schlaf/Freeze/Paralyse/Brand-Logik
  wirkt stimmig; Item-Verbrauch in Engine und Kampf-UI gleich.
- Trainer-/Siegel-/Schrein-Ablauf zusammenhängend; `defeated` wird anderswo geprüft.
- `Creature3D`/`BattleDirector` räumen beim Abbau auf; `Vfx.group` wird nach Kämpfen
  korrekt in die Szene gehängt; altes Gelände-Material wird beim Austausch entsorgt.
- Pickup-IDs in `structures.ts:243-258` existieren alle in `items.ts`; `collected` merkt sie.
- „0 Attacken“-Deadlock in `battleAction` ist nicht erreichbar (keine Art spawnt ohne Attacke).

## 6. Was geprüft wurde / was nicht

**Geprüft:** `npm run typecheck` (sauber); `npm run lint` (5 Fehler, 12 Warnungen);
`curl /api/health` und `/api/saves` → 500 ohne `DATABASE_URL`; Dev-Log zeigt
`DATABASE_URL is required` bei jedem `PUT /api/saves`; manuelles Spielen im Browser
(Starten, Laufen, Klick-zum-Laufen, Aussehen, Menüs); Code-Lesen fast aller Dateien.

**Nicht geprüft:** echte Datenbank (keine vorhanden); `next build`; echte Handys/Touch;
lange Spielsitzungen; alle Bildschirme einzeln; tiefe Grafikdateien (`character.ts`,
`models.ts`, `flora.ts`, `textures.ts`, `particles.ts`, `vegetation.ts`, `water.ts`,
`sky.ts`, `postfx.ts`, `environment.ts`) nur überflogen.

## 7. Nächste Schritte

1. Muss-Funde 1–4 reparieren (Speichern/Löschen/Backup/Prüfung). Danach von Hand testen:
   neues Spiel → speichern → Seite neu laden → Weiterspielen; löschen → Neustart → weg.
2. Sollte-Funde 5–11 (kleine Änderungen an wenigen Dateien).
3. Nice-to-haves 12–19 nach Zeit.
4. `npm run lint` und `npm run build` grün bekommen.
5. `STATE.md` nach jedem Schritt aktualisieren (Format der Skill `skills/arena-wa-state`).

## 8. Hinweise für den nächsten Agenten

- **Nutzer ist Programmier-Anfänger.** Auf Deutsch antworten, kurze Sätze, Fachwörter beim
  ersten Auftauchen erklären. Am Ende jeder Antwort: was gemacht, was der Nutzer tun kann,
  wie man es rückgängig macht.
- **Nichts aus `/home/mrgg/projekte/neue/pocketlings` anfassen** – das ist ein paralleles
  Vite-Projekt.
- **Keine Geheimnisse ins Repo.** Der GitHub-Token wurde im Chat geteilt und liegt in
  `/home/mrgg/projekte/p/wichtig` (außerhalb dieses Projekts). Er sollte erneuert werden;
  nicht in Dateien oder Commits schreiben.
- `localStorage`-Schlüssel: `pocketlings.backup.v1`, `pocketlings.owner.v1`,
  `pocketlings.settings.v1` (Preset „low“).
- Die anderen Branches (`arena_dev_claude-*`) sind Arbeit anderer Agenten – nicht anfassen.
- Kein Git-Verlauf vor diesem Übergabe-Commit; die Historie beginnt beim Basis-Commit
  `2525957` (README, `.gitignore`, `skills/`).
