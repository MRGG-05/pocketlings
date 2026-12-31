# HANDOFF.md

Stand: Session 2, Branch `arena_dev_claude-A9` (Basis `arena_dev` @ 25259570). Live-Fortschritt und Prüfnachweise: `STATE.md` (zuerst lesen).

## Was existiert (spielbar)
Vollständiges Browser-Spiel „Pocketlings": prozedurale 1536-m-Insel (Wiese, Wald, Gebirge, Canyon, Wüste, Vulkan, See, Flüsse, Meer), 8 Orte (Dörfer, Hafenstadt mit Pier, Leuchtturm, Schreine, Camp, Oase), Tag/Nacht, 4 Jahreszeiten, Wetter (sonnig/bewölkt/Regen/Nebel, Schnee im Gebirge) mit Nässe und Pfützen, 16 Pocketling-Arten, Wild-Spawns nach Biom/Wetter, rundenbasierte Kämpfe (Typen, STAB, Crit, Stat-Stufen), Fangen, XP/Level/Entwicklung, 2 Trainer (Arena Umi, Wächter Gō), Pocket-Center, Shop, Pocketdex, Karte, Kalender-Steuerung, Speichern/Laden, erweiterte Grafikeinstellungen (4 Presets + Einzelschalter).

Grafik: three.js `WebGPURenderer` (WebGPU, automatischer WebGL2-Fallback), TSL-Materialien, prozedurale PBR-Texturen mit Normal/Parallax, LOD-Terrain mit Splat-Blending, SkyMesh + PMREM-IBL, Sonnenschatten, Post-Stack: GTAO, SSR, volumetrischer Nebel, Godrays, Bloom, DOF, Grading, Display-S-Kurve (`finish-curve`), Filmic-Tonemapping, Vignette, Grain, FXAA.

## Neu in Session 2
- **Touch-Steuerung** (`src/ui/TouchControls.tsx`): analoger Joystick links unten (Pointer Events, `setPointerCapture` mit Fallback für synthetische Pointer), Buttons rechts unten: **Aktion** (sprechen/weiter), **Rennen** (Toggle), **Menü** (öffnen/schließen; im Menü schließt derselbe Button wieder). Die Overlays (Dialog, Kampf, Menü, Shop, Starterwahl) bleiben bedienbar; währenddessen ist der Joystick ausgeblendet. Erkennung: `isTouchUI()` (coarse pointer / `maxTouchPoints`), erzwingbar mit `?touch=1`, abschaltbar mit `?touch=0`. HUD-Hinweis wechselt automatisch.
- **Game-API** in `game.ts`: `setTouchMove(x,y)`, `setTouchRun(on)`, `touchInteract()`; analoge Bewegung wird in `movePlayer` mit Tastatur gemischt (Vektorlänge = Tempo, `Rennen` = 8 statt 4,6 m/s); Menü-Button ruft `toggleMenu()`.
- **Bild-Feinschliff**: Bloom-Schwelle 0,28 → 0,62 und Stärke 0,55 → 0,42 (nur echte Highlights glühen; helle Wände/Sand/Sky erzeugen keinen Schleier mehr), Grundnebel 0,00045 → 0,0003, neuer `finish-curve` (sanfte S-Kurve, 20 %) nach dem Tone-Mapping, tiefere Gras-Albedo.
- **Testwerkzeug** `tools/touch.mjs`: Headless-Test für Joystick-Bewegung, Loslassen, Menü-Roundtrip und Konsolenfehler.

## Verifiziert (siehe STATE.md CHECKS)
- 5A (`3400ac2`) und 5B (`983ed01`): `npm run build` auf sauberem, detached Worktree der jeweiligen SHA.
- Smoke (low, WebGL2, 640×360): Welt sichtbar, keine Konsolenfehler.
- `tools/touch.mjs` (960×540, `hasTouch`, `?touch=1`): Joystick, Aktion, Menü vorhanden; analoge Bewegung ~0,4–0,6 u in 2,6 s (SwiftShader-Tempo), Loslassen → 0; Menü auf/zu; keine Fehler.
- `tools/e2e.js`: Dialog, Starterwahl, Heilen, Shop, Kampf, Fangen, Dex, Trainerkampf, Orden, Entwicklung, Speichern, Menü, Flucht – alles grün.
- HIGH-Preset (kompletter Post-Stack inkl. `finish-curve`): Titel und Gameplay rendern ohne Fehler.
- Screenshots vor/nach 5B: mehr Kontrast, weniger Schleier, kräftigeres Gras.

## NICHT verifiziert
- **WebGPU-Backend** (Sandbox hat keine GPU). Der Code nutzt dieselben TSL-Nodes; der `finish-curve` ist reine sRGB-Mathematik und verhält sich auf beiden Backends gleich.
- Echte Framerate auf GPU-Hardware (Sandbox-SwiftShader: 10–90 FPS bei 320–960 px).
- Touch auf realen Geräten (nur synthetische Pointer im Headless-Browser; kein Multitouch-Pinch).
- Gamepad (nicht implementiert).

## Bekannte Schwächen
- Kampfkamera kann in Bäumen stecken.
- Erster Frame kompiliert viele Shader (Sekunden) – Ladebalken endet vorher.
- Emoji in der UI hängen von System-Schriften ab (Touch-Buttons nutzen jetzt Inline-SVGs).
- Aufgabenkopf „Podracer Rennspiel" widerspricht dem Auftragstext (Pocketlings); Auftragstext wurde umgesetzt.

## Nächste Schritte (siehe TODO.md)
1. WebGPU auf echter GPU prüfen und Post-Parameter feinjustieren. 2. Kampfkamera-Kollision. 3. Mehr Inhalt (Arten, Arenen, Quests). 4. Audio. 5. Performance (Impostors, Worker).

## Arbeitsweise
- Push über `GIT_ASKPASS` (`/tmp/gitask.sh`), Token nur als Umgebungsvariable, nie in Dateien/Remote/History.
- Test-Tools im Repo: `tools/shot.mjs`, `tools/touch.mjs`, `tools/e2e.js`, `tools/smoke.sh`; Sandbox-Setup: nspr/nss nach `~/.local/chromelibs`, Chromium via `@sparticuz/chromium` (kein Root nötig).
- PR gegen `arena_dev` wurde nicht geöffnet (kein PR-Tooling/Freigabe); Branch ist gepusht, ein Merge ist nicht autorisiert.
