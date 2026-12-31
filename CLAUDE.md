# CLAUDE.md – Agent-Handbuch für Pocketlings

## Auftrag
Pokémon-artiges 3D-Spiel „Pocketlings" im Anime-Stil (Browser, React+Vite+Tailwind, three.js WebGPU mit WebGL-Fallback). Sprache der UI/Texte: **Deutsch**. Der Aufgabenkopf nennt „Podracer Rennspiel", der Auftragstext verlangt aber Pocketlings – der Auftragstext gilt.

## Workflow-Pflichten
1. Branch: `arena_dev_claude-A9` (Basis `arena_dev`). **Nie** direkt auf die Basis pushen, nie force-pushen.
2. Skill `skills/arena-wa-state/SKILL.md` (STATE.md-Methode): ein Schritt → `STATE.md` aktualisieren → committen → pushen → Remote-SHA prüfen → Checks auf sauberem Checkout → Receipt. Beim Wiederaufnehmen zuerst `STATE.md`, dann `HANDOFF.md` lesen.
3. Skill `i-have-adhd`: Antworten beginnen mit der nächsten Aktion, nummeriert, konkret, ohne Floskeln.
4. **Token**: nie in Dateien, Remote-URL, STATE.md oder History schreiben. Push über `GIT_ASKPASS` (Skript außerhalb des Repos, z. B. `/tmp/gitask.sh`).
5. Dokumentation bei jedem Abschluss pflegen: `HANDOFF.md`, `README.md`, `CLAUDE.md`, `DESIGN.md`, `TODO.md`.
6. Vor Abschluss immer `npm run build` ausführen (Build = `vite build`, **kein** Typecheck).
7. `package.json` / `vite.config.ts` nicht von Hand editieren; Pakete mit `npm install`.

## Struktur
```
src/App.tsx               React-Shell: Canvas-Container, Titel/HUD/Dialog/Kampf/Menü
src/ui/Screens.tsx        Alle UI-Komponenten + Grafik-Panel
src/ui/TouchControls.tsx  Touch-Overlay: Joystick, Aktion/Rennen/Menü, isTouchUI()
src/game/store.ts         UI-State (useSyncExternalStore) + ref.game
src/game/settings.ts      GfxSettings, Presets, localStorage (pocketlings.gfx.v1)
src/game/data.ts          Typen, Attacken, 16 Arten, Spawns, Creature-Helfer
src/game/battle.ts        Kampflogik: act() -> Event[] (UI spielt sie ab)
src/game/creatures3d.ts   Toon+Outline-Modelle (Pocketlings, Menschen, Ball)
src/game/game.ts          Game-Klasse: Laden, Loop, Spieler, Kamera, NPCs, Wilde, Kampf-Inszenierung, Save
src/game/engine/engine.ts Renderer-Bootstrap + TSL-Post-Pipeline
src/game/world/map.ts     Höhenkarte, Biome, Flüsse, See, POIs, Pfade
src/game/world/noise.ts   Value-Noise/fbm (+ tileable)
src/game/world/textures.ts Prozedurale PBR-Texturen (Albedo+Höhe, Normal+Rauheit)
src/game/world/terrain.ts Chunk-LOD-Terrain, Splat-Material (TSL)
src/game/world/water.ts   Meer/See/Fluss-Material (Tiefe aus Half-Float-Heighttextur)
src/game/world/environment.ts Himmel, Zeit, Jahreszeiten, Wetter, Nebel, IBL, GPU-Partikel
src/game/world/props.ts   Bäume, Felsen, Gras, Gebäude, Leuchtturm, Lava, Interaktionspunkte
tools/                    Headless-Test-Werkzeuge: shot.mjs, touch.mjs, e2e.js, smoke.sh
```

## Wichtige Erkenntnisse (three r188 / TSL)
- TSL-lastige Dateien tragen `// @ts-nocheck` (Typen der TSL-Nodes sind zu streng). `tsc` meldet nur dort Rauschen.
- `renderer = new WebGPURenderer({forceWebGL})`: **Kein eigenes Canvas übergeben**; `renderer.domElement` anhängen. Fallback auf WebGL2 geschieht automatisch.
- `PCFSoftShadowMap` ist entfernt → `PCFShadowMap`. `SkyMesh.turbidity` ist deprecated (über `mieCoefficient` steuern).
- Post-Pipeline: `RenderPipeline` mit `outputColorTransform = false`, Tone-Mapping manuell via `renderOutput(...)`, danach Vignette/Grain/FXAA. MRT: `output`, `normal` (= `normalView`), `metalrough`.
- `depthAwareBlend` verlangt echte Texturknoten (kein `vec4`-Ausdruck, sonst `textureSize`-Shaderfehler) → Godrays werden mit eigenem `mix` verrechnet.
- SSR (r188) liefert unmultiplizierte Radianz → in `engine.ts` mit Fresnel/Glätte selbst addiert.
- Partikelfelder (Regen = `LineSegments`, Rest = `Points` mit `PointsNodeMaterial`) laufen komplett per `positionNode` auf der GPU (Wrap um die Kamera). Ihre Materialien bekommen ein `mrtNode` mit `vec4(0)`, damit sie keine G-Buffer-Artefakte (AO-Flecken) erzeugen.
- `InstancedMesh` + `instanceColor` wird von NodeMaterial automatisch multipliziert – nicht selbst auslesen.
- Beim ersten Frame kompilieren viele Shader; im Software-Renderer dauert das Sekunden. Tests müssen auf `game.frame > 40` warten.
- Wasser: `depthWrite` bleibt aus; Tiefe/Küstenschaum kommen aus einer Half-Float-Höhentextur.

## Touch-Steuerung
- `src/ui/TouchControls.tsx` wird in `App.tsx` auf dem Play-Screen gemountet; `isTouchUI()` erkennt Touch-Geräte, `?touch=1|0` erzwingt/abschaltet.
- Das Overlay ist während Dialog/Kampf/Menü/Shop/Starterwahl ausgeblendet; diese UI bleibt regulär bedienbar.
- `window.__game.setTouchMove(x, y)` (x = rechts, y = vorwärts, jeweils −1..1), `setTouchRun(bool)`, `touchInteract()`. Die Bewegung wird in `movePlayer` mit der Tastatur gemischt; die Vektorlänge bestimmt das Tempo.
- Pointer Events mit `setPointerCapture`; synthetische Pointer (Tests) funktionieren, weil Captures in try/catch liegen.
- Touch-Buttons nutzen Inline-SVGs statt Emoji (Schrift-Unabhängigkeit).

## Tests (headless, ohne GPU)
Chromium ist nach `sudo apt-get install -y libnspr4 libnss3 libatk1.0-0 libatk-bridge2.0-0 libdbus-1-3 libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libgbm1 libxkbcommon0 libasound2 libatspi2.0-0` und `npx playwright-core install chromium-headless-shell` nutzbar (WebGL2 via SwiftShader; **WebGPU ist headless nicht verfügbar**).

```bash
# Sandbox ohne Root: nspr/nss nach ~/.local/chromelibs entpacken, @sparticuz/chromium als Browser nutzen
# (tools/touch.mjs zeigt das Muster; LD_LIBRARY_PATH=~/.local/chromelibs/usr/lib/x86_64-linux-gnu)
mkdir -p /tmp/pw && cd /tmp/pw && npm i playwright-core && cp <repo>/tools/shot.mjs .
npm run build
DIST=<repo>/dist W=640 H=360 node shot.mjs "preset=low&webgl=1&autostart=1&starter=embrix" /tmp/out "window.__game.debugBattle('bunnimo',4)"
# Ende-zu-Ende-Spieltest:
W=320 H=180 node shot.mjs "preset=low&webgl=1" /tmp/e "$(cat <repo>/tools/e2e.js)"
```
Touch-Test: `node tools/touch.mjs` (960×540, `hasTouch`, `?touch=1`) prüft Joystick-Bewegung, Loslassen, Menü-Roundtrip und Fehlerfreiheit.

`window.__game`, `window.__ui`, `window.__ready` werden von `App.tsx` gesetzt. Nützlich: `__game.debugCam(...)` (nur im alten Skelett), `__game.debugBattle(sp,lv)`, `__game.env.setHour/Season/Weather`.

## Konventionen
- Welt-Koordinaten: x Ost, z Süd, y oben; Weltgröße 1536 m, Zelle 1,5 m, Chunk 96 m. Meeresspiegel 0, Seespiegel 2,2.
- Neue Pocketling-Art: Eintrag in `SPECIES` (data.ts) mit `look`-Parametern – das Modell wird automatisch gebaut. Spawn-Tabelle in `SPAWNS`.
- Neue Attacke: `MOVES` in data.ts; Effekt-Art `kind` ist `dmg|buffAtk|buffDef|debuffAtk|heal`.
- Neue Gebäude/POIs: `POIS` in map.ts (Flattening automatisch) + Zweig in `Props.buildPOIs` (props.ts).
- UI spricht mit dem Spiel über `ref.game`, das Spiel mit der UI über `ui.set(...)`.
- Grafik-Finish: `finish-curve` in `engine.ts` ist eine display-referierte S-Kurve (20 %) nach `renderOutput`; Bloom-Schwelle 0,62. Beides ist absichtlich dezent – nicht ohne Screenshot-Vergleich ändern.
