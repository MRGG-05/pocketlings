# HANDOFF.md

Stand: Session 1, Branch `arena_dev_claude-A9` (Basis `arena_dev` @ 25259570). Live-Fortschritt und Prüfnachweise: `STATE.md` (zuerst lesen).

## Was existiert (spielbar)
Vollständiges Browser-Spiel „Pocketlings": prozedurale 1536-m-Insel (Wiese, Wald, Gebirge, Canyon, Wüste, Vulkan, See, Flüsse, Meer), 8 Orte (Dörfer, Hafenstadt mit Pier, Leuchtturm, Schreine, Camp, Oase), Tag/Nacht, 4 Jahreszeiten, Wetter (sonnig/bewölkt/Regen/Nebel, Schnee im Gebirge) mit Nässe und Pfützen, 16 Pocketling-Arten, Wild-Spawns nach Biom/Wetter, rundenbasierte Kämpfe (Typen, STAB, Crit, Stat-Stufen), Fangen, XP/Level/Entwicklung, 2 Trainer (Arena Umi, Wächter Gō), Pocket-Center, Shop, Pocketdex, Karte, Kalender-Steuerung, Speichern/Laden, erweiterte Grafikeinstellungen (4 Presets + Einzelschalter).

Grafik: three.js `WebGPURenderer` (WebGPU, automatischer WebGL2-Fallback), TSL-Materialien, prozedurale PBR-Texturen mit Normal/Parallax, LOD-Terrain mit Splat-Blending, SkyMesh + PMREM-IBL, Sonnenschatten, Post-Stack: GTAO, SSR, volumetrischer Nebel, Godrays, Bloom, DOF, Grading, Filmic-Tonemapping, Vignette, Grain, FXAA.

## Verifiziert (siehe STATE.md CHECKS)
- `npm run build` auf sauberem Worktree der gepushten SHA.
- Headless Chromium (WebGL2/SwiftShader): Laden ohne Konsolenfehler, Welt sichtbar, `high`-Preset baut alle Effekte ohne Shaderfehler.
- Skriptgesteuerter End-to-End-Test (`tools/e2e.js`): Dialog, Starterwahl, Heilen, Shop, Kampf, Fangen, Dex, Trainerkampf, Orden, Entwicklung, Speichern, Menü, Flucht.

- `high`-Preset (alle Post-Effekte: gtao, ssr, volumetric-fog, godrays, bloom, grading, vignette, grain, fxaa) auf sauberem Worktree: Weltstart ohne Konsolenfehler, Screenshot gerendert.

## NICHT verifiziert
- **WebGPU-Backend** (Sandbox hat keine GPU). Der Code nutzt dieselben TSL-Nodes; erwartete Unterschiede: Partikelgröße (`PointsNodeMaterial`), SSR/GTAO-Parameter.
- Echte Framerate auf GPU-Hardware (im Sandbox-Renderer 10–50 FPS bei 320–960 px).
- Touch-Bedienung (nicht implementiert).

## Bekannte Schwächen
- Kampfkamera kann in Bäumen stecken. Gras-/Prop-Dichte und LOD sind nicht auf schwache Geräte getestet.
- Erster Frame kompiliert viele Shader (Sekunden) – Ladebalken endet vorher.
- Emoji in der UI hängen von System-Schriften ab.
- Aufgabenkopf „Podracer Rennspiel" widerspricht dem Auftragstext (Pocketlings); Auftragstext wurde umgesetzt.

## Nächste Schritte (siehe TODO.md)
1. Auf echter GPU im WebGPU-Modus testen und Post-Parameter feinjustieren.
2. Touch/Gamepad. 3. Mehr Inhalt (Arten, Arenen, Quests). 4. Audio.

## Arbeitsweise dieser Session
- Hilfsskripte für STATE/Commit/Push lagen in `/tmp` (nicht im Repo). Push mit `GIT_ASKPASS`, Token nie gespeichert. Test-Tools jetzt in `tools/` (`shot.mjs`, `e2e.js`, `smoke.sh`).
- PR gegen `arena_dev` wurde nicht geöffnet (keine Freigabe/kein `gh`); Branch ist gepusht.
