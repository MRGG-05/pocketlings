# Handoff – Session 1

## Stand
Spielbarer Stand von Pocketlings auf `arena_dev_claude-A10` (Basis `arena_dev`). Kein PR geöffnet.

## Stack
Next.js 16 (App Router), three.js r188 (`three/webgpu` + TSL), Tailwind 4, Drizzle + PostgreSQL. Tests mit `node:test` über `tsx`.

## Aufbau
| Pfad | Inhalt |
|---|---|
| `src/game/Game.ts` | Engine, Eingabe, Kamera, NPCs, Begegnungen |
| `src/game/render.ts` | Renderer und Post-Processing |
| `src/game/battle.ts`, `rules.ts`, `data.ts`, `arena.ts` | Spiellogik (getestet) |
| `src/game/models.ts` | Prozedurale Figuren |
| `src/game/world/` | Terrain, Texturen, Himmel/Wetter, Wasser, Vegetation, Bauten |
| `src/components/` | HUD, Kampf, Menüs |
| `src/app/api/save/route.ts` | Speichern/Laden (`saves`-Tabelle) |

Alle Assets entstehen im Code. Es gibt keine Bild- oder Modell-Dateien (außer `icon.svg`).

## Geprüft
- typegen, tsc, Unit-Tests, Build
- Headless WebGL2: alle Regionen, Regen, Schnee, Nacht, Stufe Hoch und Ultra, Handy-Breite
- Starterwahl, Angriff, Fangen, Flucht, Dialog, Heilen, Pocketdex, Speichern in PostgreSQL

## Nicht geprüft
- **WebGPU-Bild:** Backend startet und sendet Draw-Calls ohne Validierungsfehler, das Bild war headless nicht auslesbar.
- Bildrate auf echter Hardware, Touch-Steuerung auf echtem Gerät
- Arena-Kampf und Niederlage im Browser (Logik nur per Unit-Test)

## In dieser Session behobene Fehler
- Absturz der Spielschleife am Kampfende
- Kampf im Fluss (Figuren unter Wasser)
- Schnee/Pfützen unsichtbar, SSR-Sprenkel auf Figuren, Bäume vor der Kamera

## Hinweise
- Der Auftrag hatte die Überschrift "Podracer Rennspiel", der Inhalt beschreibt Pocketlings. Gebaut wurde Pocketlings.
- Der GitHub-Token liegt nicht im Repo. Er wurde im Chat im Klartext geteilt und sollte erneuert werden.
- Sechs Test-Screenshots sind in der Git-Historie (Commit zu 3A), im Arbeitsstand gelöscht.

## Nächster Schritt
`TODO.md`, Punkt 1: WebGPU in einem echten Browser ansehen.
