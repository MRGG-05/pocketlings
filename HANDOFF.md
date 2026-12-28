# HANDOFF

**Nächste Aktion:** Spiel auf einem Rechner mit echter GPU öffnen und FPS notieren (Einstellungen → Leistungsanzeige).

## Stand (Session 1)

Spielbar: Titel → Starterwahl → offene Welt → Kampf/Fang → Team, Dex, Karte, Einstellungen → Speichern.

Basis war ein leeres Repo (README, `.gitignore`, Skill). Ins Root kam das Next.js-Template, darauf das Spiel.

## Stack

Next.js 16 (App Router), React 19, three r188 (`three/webgpu` + TSL), Tailwind 4, Drizzle + PostgreSQL.

## Dateikarte

| Pfad | Inhalt |
|---|---|
| `src/game/Game.ts` | Schleife, Steuerung, Kamera, Kampfablauf, Debug-Parameter |
| `src/game/world/map.ts` | Kartenlayout, `heightAt`, Biome, Wege, Fluss, Brücken |
| `src/game/world/terrain.ts` | Chunks, Splat-PBR, Parallax, Nässe, Pfützen, Schnee, Lava |
| `src/game/world/{water,sky,weather,particles}.ts` | Wasser, Himmel/IBL, Klima und Nebel, Partikel |
| `src/game/world/{vegetation,structures,textures}.ts` | Bäume und Gras, Bauwerke, prozedurale Texturen |
| `src/game/render/pipeline.ts` | GTAO, SSGI, SSR, God Rays, Bloom, SMAA |
| `src/game/entities/` | Toon-Material, Pocketlings, Trainer |
| `src/game/data/`, `logic/battle.ts` | Arten, Attacken, NPCs, Regeln |
| `src/game/{settings,save}.ts` | Grafikprofile, Spielstandformat und Prüfung |
| `src/components/` | HUD, Kampf, Menüs |
| `src/app/api/save/route.ts` | GET/PUT Spielstand (legt Tabelle bei Bedarf an) |

Alle Assets entstehen im Code. Keine Bild- oder Modelldateien.

## Geprüft

| Prüfung | Ergebnis |
|---|---|
| typegen, tsc, ESLint, Build | siehe `STATE.md` |
| WebGL 2 (SwiftShader): Dorf, Kampf, Regen, Winter, Wüste, Vulkan, Hafen, Nacht | rendert |
| WebGPU (SwiftShader): Hoch und Ultra | rendert, keine Konsolenfehler |
| E2E: Starter, Kampf, Fang, DB-Speichern, Händler, Trainer, Schnellreise, Weiterspielen | bestanden |
| Mobil 390 × 760 (Kampfansicht) | bedienbar |

## Nicht geprüft

- Echte GPU, FPS, Speicherverbrauch.
- Echtes Touch-Gerät (Joystick).
- Langes Spielen über mehrere Jahreszeiten.
- Firefox und Safari.

## Entscheidungen

- WebGPURenderer mit eingebautem WebGL-2-Fallback: ein Codepfad.
- Planare Spiegelung für Wasser statt SSR: stabiler.
- Speicherslot ohne Login: zufällige UUID. Wer die UUID kennt, kann den Stand lesen und ändern.

## Git

Branch `arena_dev_claude-A7`, Basis `arena_dev` (`2525957`). Push mit Token des Nutzers über einen lokalen Credential-Helper. Der Token steht in keiner Repo-Datei. Er wurde im Klartext im Auftrag geteilt und sollte widerrufen werden, sobald die Arbeit endet.
