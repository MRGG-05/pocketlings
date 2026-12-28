# HANDOFF.md – Übergabe an den nächsten Agenten

## Stand in einem Satz

Pocketlings läuft als Next.js-App mit 3D-Welt (Three.js WebGPU mit WebGL-2-Fallback), Wetter, Jahreszeiten, Tag-Nacht-Zyklus, Grasbegegnungen, rundenbasierten Kämpfen, Fangen, Team und Speicherung in PostgreSQL. Typecheck und Build sind grün. Ein echter Browser-Test steht noch aus.

## Git

- Repo: `https://github.com/MRGG-05/pocketlings.git`
- Basis: `arena_dev` (`25259570d56b018b007057fef2f1cb4a278e106c`)
- Arbeitsbranch: `arena_dev_claude-A8`
- Kein Pull Request geöffnet. Ziel ist die Basis `arena_dev`. Merge nur nach Freigabe.
- Der Push-Token wird pro Befehl übergeben und nie gespeichert.

## Commit-Verlauf (neueste zuerst)

| Schritt | Commit | Inhalt |
|---|---|---|
| 4A | `edddee743f5063163ec940d8fd8468e7f391e09e` | Drizzle-Tabelle `players`, Save-API, Autosave, Neues Spiel, Profil-ID |
| 3A | `f783302554fdfc24b88c575db2deadc94967e9dd` | Trainer, Grasbegegnungen, Kreaturen, Kampf, Fangen, Team |
| 2B | `30cf2f27dd5f95c1c00d54f8b954bbb2c84c30f3` | Wetter, Jahreszeiten, Tag-Nacht, Umwelt- und Grafikpanel |
| 2A | `871d5794645fd8c2bd9133ab937dffcaf46019da` | Renderer, Biome, Terrain, Wasser, Props, Dörfer, Leuchtturm |
| 1A | `5948580633b574d2b28f8125d1ae61c8fdbf2061` | Scaffold, three.js, Planung |

Receipts (nur STATE.md): `f0ca03a` (3A), `dda42dd` (2B), `97b4c23` (2A), `17a37b0` (1A).

## Wo was liegt

- Welt und Biome: `src/game/world.ts` (Höhenfunktion `sampleTerrain`, Landmarken, Flusspfad, Schlucht, See, Vulkan)
- Terrain und Wasser: `src/game/terrain.ts`
- Props, Dörfer, Leuchtturm, Lava: `src/game/props.ts`
- Gras und Trainer: `src/game/field.ts`
- Umwelt: `src/game/environment.ts`
- Engine (Renderer, Kamera, Bewegung, Begegnungen): `src/game/engine.ts`
- Kampfregeln (rein, testbar): `src/game/battle.ts`
- Kreaturen und Typen: `src/game/species.ts`
- Speicher: `src/game/save.ts` (Client), `src/game/saveValidation.ts` (Server), `src/app/api/save/route.ts`
- Datenbank: `src/db/schema.ts` (Tabelle `players`, bereits per `drizzle-kit push` angelegt)
- UI: `src/components/PocketlingsGame.tsx`, `BattleOverlay.tsx`, `ControlPanel.tsx`

## Wie testen

1. `npm install`
2. `npx drizzle-kit push --force`
3. `npm run dev` (oder `build_and_start`) und `http://localhost:3000` öffnen
4. Testablauf: Mit WASD ins hohe Gras laufen, bis ein Kampf startet. Fangen, Team prüfen, speichern, Seite neu laden. Der Stand muss erhalten bleiben.
5. Umwelt-Panel: Wetter auf Regen, Jahreszeit auf Herbst stellen, Uhrzeit verschieben.

## Bekannte Grenzen

- WebGPU ist in der Sandbox nicht prüfbar. Der WebGL-2-Fallback ist ebenfalls nur über Typecheck und Build abgesichert.
- Kampfregeln haben keine automatisierten Tests.
- Die Pfützen-Logik ist global (Rauheit und Dunkelheit des Bodens), nicht pro Pfütze.
- God Rays, SSR, PBR-Texturen und Post-Processing fehlen (siehe `TODO.md`).
- Der Speicher ist an ein Browser-Profil gebunden, nicht an ein Konto.

## Nächste Aktionen (in dieser Reihenfolge)

1. Im Browser starten und den Testablauf oben durchspielen. Fehler mit Konsolenausgabe festhalten.
2. Unit-Tests für `battle.ts` ergänzen.
3. Erst danach die Grafik-Punkte aus `TODO.md` (PBR-Texturen zuerst, dann Pfützen und God Rays).

## Hinweise für die Fortsetzung

- Lies `STATE.md` und dann dieses Dokument. Vor jeder Änderung den Guard ausführen.
- Der Skill liegt unter `skills/arena-wa-state/`.
- Für Abschlüsse gilt: typegen, tsc, build, dann `build_and_start`.
